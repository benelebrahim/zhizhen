"""DeepSeek AI verification and micro-task evaluation service (Zero-VPN China direct)."""

from __future__ import annotations

import asyncio
import difflib
import json
import logging
import os
import re
import uuid
from typing import Any, Optional

from fastapi import HTTPException
from openai import APIConnectionError, APIStatusError, APITimeoutError, AsyncOpenAI, RateLimitError

from backend.config import (
    DEEPSEEK_API_KEY,
    DEEPSEEK_BASE_URL,
    DEEPSEEK_MODEL,
    DEEPSEEK_TIMEOUT_SECONDS,
)
from backend.schemas import (
    AuditResponse,
    ClaimItem,
    MicroTask,
    RubricScoreItem,
    TaskEvaluationRequest,
    TaskEvaluationResponse,
)

logger = logging.getLogger("zhizhen.deepseek")

VALID_CATEGORIES = {"experience", "skills", "metrics", "education"}
VALID_STATUSES = {"verified", "needs_probing", "high_risk"}
VALID_RECOMMENDATIONS = {"strong_hire", "proceed_with_caution", "reject"}

RECOMMENDATION_LABELS: dict[str, str] = {
    "strong_hire": "建议推进录用",
    "proceed_with_caution": "谨慎复核面试",
    "reject": "存在高风险，建议淘汰",
}


def _get_client() -> AsyncOpenAI:
    api_key = os.getenv("DEEPSEEK_API_KEY", DEEPSEEK_API_KEY).strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="服务端尚未配置 DEEPSEEK_API_KEY，请在 .env 文件中完成配置后重试。",
        )
    base_url = os.getenv("DEEPSEEK_BASE_URL", DEEPSEEK_BASE_URL).strip() or "https://api.deepseek.com"
    return AsyncOpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=DEEPSEEK_TIMEOUT_SECONDS,
        max_retries=0,  # Explicit single-retry loop managed below
    )


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Defensively extract a JSON object from LLM output, stripping markdown fences if present."""
    if not raw_text:
        return {}

    cleaned = raw_text.strip()

    # Strip ```json ... ``` or ``` ... ``` fences
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    # Direct parse first
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    # Fallback: find first balanced JSON object {...}
    start = cleaned.find("{")
    if start != -1:
        depth = 0
        in_string = False
        escape = False
        for idx in range(start, len(cleaned)):
            ch = cleaned[idx]
            if escape:
                escape = False
                continue
            if ch == "\\" and in_string:
                escape = True
                continue
            if ch == '"':
                in_string = not in_string
                continue
            if not in_string:
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        candidate = cleaned[start : idx + 1]
                        try:
                            parsed = json.loads(candidate)
                            if isinstance(parsed, dict):
                                return parsed
                        except json.JSONDecodeError:
                            break
    return {}


def ground_verbatim_quote(quote: str, resume_text: str) -> str:
    """
    Ensure verbatim_quote maps cleanly to an exact substring in resume_text whenever possible.
    Never crashes even on malformed or empty inputs.
    """
    if not resume_text:
        return (quote or "").strip()

    candidate = (quote or "").strip().strip('"').strip("'").strip("“”")
    if not candidate:
        first_line = next((line.strip() for line in resume_text.splitlines() if line.strip()), "")
        return first_line[:80]

    # 1. Exact match
    if candidate in resume_text:
        return candidate

    # 2. Whitespace-collapsed regex match mapping back to original exact slice
    tokens = [re.escape(part) for part in candidate.split() if part]
    if tokens:
        pattern = r"\s+".join(tokens)
        match = re.search(pattern, resume_text)
        if match:
            return resume_text[match.start() : match.end()]

    # 3. Line / clause level fuzzy alignment to snap to an exact verbatim substring
    segments: list[str] = []
    for raw_line in resume_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        segments.append(line)
        for clause in re.split(r"[。；;]", line):
            clause = clause.strip()
            if len(clause) >= 8:
                segments.append(clause)

    best_segment = ""
    best_ratio = 0.0
    for seg in segments:
        ratio = difflib.SequenceMatcher(None, candidate, seg).ratio()
        if ratio > best_ratio:
            best_ratio = ratio
            best_segment = seg

    if best_segment and best_ratio >= 0.45 and best_segment in resume_text:
        return best_segment

    # 4. Return trimmed candidate if approximate only (never crash)
    return candidate


def _clamp_int(value: Any, low: int = 0, high: int = 100, default: int = 50) -> int:
    try:
        num = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(low, min(high, num))


def _ensure_str_list(value: Any, fallback: list[str]) -> list[str]:
    if isinstance(value, list):
        cleaned = [str(item).strip() for item in value if str(item).strip()]
        if cleaned:
            return cleaned
    elif isinstance(value, str) and value.strip():
        return [value.strip()]
    return fallback


def _extract_candidate_name_fallback(resume_text: str) -> str:
    patterns = [
        r"(?:姓名|名字)\s*[:：]\s*([^\s|｜,，/]{2,12})",
        r"^([^\s|｜,，/:：]{2,6})\s*$",
    ]
    for pattern in patterns:
        match = re.search(pattern, resume_text, flags=re.MULTILINE)
        if match:
            return match.group(1).strip()
    return "候选人"


async def _call_deepseek_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> dict[str, Any]:
    """Call DeepSeek (deepseek-flash via https://api.deepseek.com) with JSON mode, 60s timeout, and 1 retry."""
    client = _get_client()
    model_name = os.getenv("DEEPSEEK_MODEL", DEEPSEEK_MODEL).strip() or "deepseek-flash"
    last_error: Optional[Exception] = None

    for attempt in range(2):
        try:
            response = await client.chat.completions.create(
                model=model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=temperature,
                timeout=DEEPSEEK_TIMEOUT_SECONDS,
            )
            content = response.choices[0].message.content or "{}"
            return extract_json_object(content)
        except (APITimeoutError, APIConnectionError, RateLimitError) as exc:
            last_error = exc
            logger.warning("DeepSeek transient error on attempt %d: %s", attempt + 1, exc)
            if attempt == 0:
                await asyncio.sleep(1.5)
                continue
        except APIStatusError as exc:
            last_error = exc
            status_code = getattr(exc, "status_code", 500)
            logger.warning("DeepSeek status error %s on attempt %d: %s", status_code, attempt + 1, exc)
            if status_code == 401:
                raise HTTPException(
                    status_code=502,
                    detail="DeepSeek API 密钥无效或已过期（HTTP 401），请检查 .env 中的 DEEPSEEK_API_KEY 配置。",
                ) from exc
            if status_code == 402:
                raise HTTPException(
                    status_code=502,
                    detail="DeepSeek API 账户余额不足（HTTP 402），请在 DeepSeek 开放平台充值或更换有效密钥后重试。",
                ) from exc
            if status_code in (429, 500, 502, 503, 504) and attempt == 0:
                await asyncio.sleep(1.5)
                continue
            break
        except Exception as exc:
            last_error = exc
            logger.exception("Unexpected error calling DeepSeek")
            break

    raise HTTPException(
        status_code=502,
        detail=f"AI 核验引擎暂时不可用，请稍后重试。（上游错误：{type(last_error).__name__ if last_error else 'UnknownError'}）",
    )


def _normalize_audit_response(
    raw: dict[str, Any],
    resume_text: str,
    target_role: str,
) -> AuditResponse:
    """Normalize LLM JSON into a strictly valid AuditResponse with resilient fallback defaults."""
    session_id = str(uuid.uuid4())
    candidate_name = str(raw.get("candidate_name") or "").strip() or _extract_candidate_name_fallback(resume_text)
    resolved_role = str(raw.get("target_role") or "").strip() or target_role.strip() or "目标岗位"
    authenticity_score = _clamp_int(raw.get("authenticity_score"), 0, 100, default=55)
    executive_summary = (
        str(raw.get("executive_summary") or "").strip()
        or "系统已完成简历声明核验，建议结合下方风险点与 5 分钟微工位实测进一步确认候选人真实工程能力。"
    )

    raw_claims = raw.get("claims")
    claims: list[ClaimItem] = []
    if isinstance(raw_claims, list):
        for idx, item in enumerate(raw_claims[:6], start=1):
            if not isinstance(item, dict):
                continue
            category = str(item.get("category") or "experience").strip().lower()
            if category not in VALID_CATEGORIES:
                category = "experience"
            status = str(item.get("status") or "needs_probing").strip().lower()
            if status not in VALID_STATUSES:
                status = "needs_probing"
            quote = ground_verbatim_quote(str(item.get("verbatim_quote") or ""), resume_text)
            claim_summary = str(item.get("claim_summary") or "").strip() or f"关键经历声明 #{idx}"
            reasoning = (
                str(item.get("reasoning") or "").strip()
                or "该项声明缺少足够的工程上下文支撑，建议面试中核实具体细节与个人职责边界。"
            )
            interview_question = (
                str(item.get("interview_question") or "").strip()
                or "请结合当时线上真实数据规模，还原您在该项目中的核心架构决策与排查细节。"
            )
            claims.append(
                ClaimItem(
                    id=str(item.get("id") or f"claim-{idx}").strip() or f"claim-{idx}",
                    category=category,  # type: ignore[arg-type]
                    claim_summary=claim_summary,
                    verbatim_quote=quote,
                    status=status,  # type: ignore[arg-type]
                    reasoning=reasoning,
                    interview_question=interview_question,
                )
            )

    if not claims:
        fallback_quote = ground_verbatim_quote("", resume_text)
        claims.append(
            ClaimItem(
                id="claim-1",
                category="experience",
                claim_summary="简历核心项目经历需补充真实工程边界",
                verbatim_quote=fallback_quote,
                status="needs_probing",
                reasoning="AI 未能从简历中解析出完整结构化声明，建议通过现场实操进一步验证。",
                interview_question="请详细介绍您近期主导的最复杂项目，包括架构瓶颈、个人编码比例及线上监控指标。",
            )
        )

    raw_task = raw.get("micro_task") if isinstance(raw.get("micro_task"), dict) else {}
    task_title = str(raw_task.get("title") or "").strip() or f"{resolved_role} 核心能力 5 分钟实战排查"
    task_scenario = (
        str(raw_task.get("scenario") or "").strip()
        or "线上核心接口在流量高峰期出现延迟飙升与数据一致性告警，请基于您的简历技术栈给出可落地的排查与架构修正方案。"
    )
    task_instructions = _ensure_str_list(
        raw_task.get("instructions"),
        [
            "定位当前设计中的核心架构缺陷或反模式，并说明触发原因。",
            "给出符合生产标准的改进架构或核心代码/SQL 修正方案。",
            "列出关键监控指标、容量估算假设与压测验证步骤。",
        ],
    )
    starter_content = (
        str(raw_task.get("starter_content") or "").strip()
        or "# 请在下方填写您的根因分析、修正方案与关键量化指标\n\n## 1. 核心问题定位\n\n## 2. 生产级修正设计\n\n## 3. 容量与容灾验证\n"
    )
    time_limit = _clamp_int(raw_task.get("time_limit_seconds"), 60, 1800, default=300)
    # Keep standard 5-minute workstation contract at 300s unless explicitly valid
    if time_limit != 300:
        time_limit = 300
    evaluation_rubric = _ensure_str_list(
        raw_task.get("evaluation_rubric"),
        [
            "工程原理准确性：是否能指出明显违背底层原理的设计错误",
            "方案可落地性：是否给出清晰的参数配置、并发控制或降级策略",
            "量化与边界意识：对 QPS/TPS、延迟、一致性权衡是否具备真实生产认知",
        ],
    )

    micro_task = MicroTask(
        task_id=str(raw_task.get("task_id") or "task-1").strip() or "task-1",
        title=task_title,
        scenario=task_scenario,
        instructions=task_instructions,
        starter_content=starter_content,
        time_limit_seconds=time_limit,
        evaluation_rubric=evaluation_rubric,
    )

    return AuditResponse(
        session_id=session_id,
        candidate_name=candidate_name,
        target_role=resolved_role,
        authenticity_score=authenticity_score,
        executive_summary=executive_summary,
        claims=claims,
        micro_task=micro_task,
        extracted_resume_text=resume_text,
    )


async def audit_resume(
    resume_text: str,
    job_description: str,
    target_role: str,
) -> AuditResponse:
    """Run DeepSeek resume authenticity audit and dynamic 5-minute micro-task generation."""
    system_prompt = """你是「职真 (ZhiZhen)」企业级招聘核验与反简历注水审计专家（服务于智联招聘企业客户）。
你的任务是对候选人简历与目标岗位 JD 进行冷静、客观、严谨的工程真实性审计，严禁情绪化措辞，必须给出扎实的工程依据。

核心评分权重标准（authenticity_score 0-100）：
- 工程原理一致性（35%）：技术选型与底层原理是否存在硬伤或自相矛盾（如单机 MySQL 50万 TPS、2节点 Redis 哨兵零丢失且无脑裂、关闭 InnoDB 事务存视频等）。
- 量化指标合理性（30%）：QPS/TPS、用户量、SLA、准确率、延迟指标是否与公司规模、团队体量和工作年限匹配。
- 职责边界自洽性（20%）：核心架构声称是否与同期基础 CRUD/实习任务存在明显落差。
- 岗位匹配与证据完整度（15%）：关键声明是否有可验证的技术细节支撑。

你必须严格输出合法 JSON 对象，字段结构完全遵循以下格式：
{
  "candidate_name": "从简历提取的候选人姓名",
  "target_role": "目标岗位名称",
  "authenticity_score": 0到100的整数,
  "executive_summary": "120-200字简体中文高管核验摘要，直指核心风险与整体可信度",
  "claims": [
    {
      "id": "claim-1",
      "category": "experience | skills | metrics | education",
      "claim_summary": "一句话概括该核心声明",
      "verbatim_quote": "必须从简历原文中逐字逐句精确复制的连续原句片段，严禁改写或省略中间字符",
      "status": "verified | needs_probing | high_risk",
      "reasoning": "具体、专业的工程核验分析（指出矛盾点、物理极限或可信依据）",
      "interview_question": "针对该声明的一道尖锐、可落地的技术追问话术"
    }
  ],
  "micro_task": {
    "task_id": "task-1",
    "title": "直击最高风险声明的 5 分钟微工位实战任务标题",
    "scenario": "真实的线上故障/架构评审场景描述，直接检验候选人最高风险的简历声称",
    "instructions": ["具体操作要求1", "具体操作要求2", "具体操作要求3"],
    "starter_content": "带注释的问题代码片段、配置清单或架构评审模板，供候选人在 5 分钟内直接修改作答",
    "time_limit_seconds": 300,
    "evaluation_rubric": ["评分标准1", "评分标准2", "评分标准3", "评分标准4"]
  }
}

严格要求：
1. claims 必须提取 4 到 6 条最有价值的关键事实声明，覆盖高风险点与相对可信点。
2. 每条 claim 的 verbatim_quote 必须是简历原文中的精确连续子串（完全匹配标点与空格），用于系统高亮溯源。
3. micro_task 必须直击简历中风险最高的技术声明，难度适中但真伪立辨，适合 5 分钟（300 秒）内作答。
4. 所有输出文案必须使用简体中文。"""

    user_prompt = f"""【目标岗位】
{target_role.strip() or "未指定岗位"}

【岗位职责与任职要求 (JD)】
{job_description.strip() or "（未提供详细 JD，请依据目标岗位行业标准进行核验）"}

【候选人简历原文】
{resume_text.strip()}

请严格按 JSON 格式返回完整核验结果。"""

    raw = await _call_deepseek_json(system_prompt=system_prompt, user_prompt=user_prompt, temperature=0.2)
    return _normalize_audit_response(raw=raw, resume_text=resume_text, target_role=target_role)


def _normalize_evaluation_response(
    raw: dict[str, Any],
    req: TaskEvaluationRequest,
    baseline_auth_score: int,
) -> TaskEvaluationResponse:
    task_score = _clamp_int(raw.get("task_score"), 0, 100, default=50)

    # Weighted combined score: 45% resume authenticity + 55% live micro-workstation task
    computed_combined = int(round(baseline_auth_score * 0.45 + task_score * 0.55))
    combined_trust_score = _clamp_int(raw.get("combined_trust_score"), 0, 100, default=computed_combined)
    # Keep combined score bounded close to objective weighted score to avoid LLM hallucinated scoring jumps
    if abs(combined_trust_score - computed_combined) > 15:
        combined_trust_score = computed_combined

    recommendation = str(raw.get("recommendation") or "").strip().lower()
    if recommendation not in VALID_RECOMMENDATIONS:
        if combined_trust_score >= 75 and task_score >= 70:
            recommendation = "strong_hire"
        elif combined_trust_score >= 48 and task_score >= 45:
            recommendation = "proceed_with_caution"
        else:
            recommendation = "reject"

    recommendation_label = (
        str(raw.get("recommendation_label") or "").strip()
        or RECOMMENDATION_LABELS[recommendation]
    )

    strengths = _ensure_str_list(
        raw.get("strengths"),
        ["候选人在规定时间内完成了作答提交，展现了基础的问题响应意识。"],
    )
    gaps_and_red_flags = _ensure_str_list(
        raw.get("gaps_and_red_flags"),
        ["作答内容在底层原理与生产级细节方面仍有欠缺，与简历高阶声明存在差距。"],
    )

    raw_breakdown = raw.get("rubric_breakdown")
    rubric_breakdown: list[RubricScoreItem] = []
    if isinstance(raw_breakdown, list):
        for item in raw_breakdown:
            if not isinstance(item, dict):
                continue
            criterion = str(item.get("criterion") or "").strip()
            if not criterion:
                continue
            rubric_breakdown.append(
                RubricScoreItem(
                    criterion=criterion,
                    score=_clamp_int(item.get("score"), 0, 100, default=task_score),
                    comment=str(item.get("comment") or "已按标准完成评分。").strip(),
                )
            )

    if not rubric_breakdown:
        for rubric_item in req.micro_task.evaluation_rubric:
            rubric_breakdown.append(
                RubricScoreItem(
                    criterion=rubric_item,
                    score=task_score,
                    comment="结合候选人微工位实测作答情况综合评定。",
                )
            )

    hiring_manager_verdict = (
        str(raw.get("hiring_manager_verdict") or "").strip()
        or f"综合简历真实度（{baseline_auth_score}分）与微工位实测表现（{task_score}分），当前综合可信度为 {combined_trust_score} 分，建议结论：{recommendation_label}。"
    )

    follow_up_questions = _ensure_str_list(
        raw.get("follow_up_questions"),
        [
            "请结合您刚才微工位中的修正方案，说明在流量翻倍时系统的第一个瓶颈点在哪里？",
            "如果线上发生主从切换导致数据短暂不一致，您的具体补偿与对账机制如何落地？",
        ],
    )

    return TaskEvaluationResponse(
        session_id=req.session_id,
        task_id=req.micro_task.task_id,
        task_score=task_score,
        combined_trust_score=combined_trust_score,
        recommendation=recommendation,  # type: ignore[arg-type]
        recommendation_label=recommendation_label,
        strengths=strengths,
        gaps_and_red_flags=gaps_and_red_flags,
        rubric_breakdown=rubric_breakdown,
        hiring_manager_verdict=hiring_manager_verdict,
        follow_up_questions=follow_up_questions,
    )


async def evaluate_micro_task(
    req: TaskEvaluationRequest,
    baseline_auth_score: int = 55,
    prior_claims: Optional[list[ClaimItem]] = None,
) -> TaskEvaluationResponse:
    """Evaluate candidate's 5-minute micro-workstation submission via DeepSeek."""
    submission = (req.candidate_submission or "").strip()
    starter = (req.micro_task.starter_content or "").strip()

    # Fast deterministic guard for empty or untouched submissions (still honest & clear)
    if not submission or submission == starter:
        combined = int(round(baseline_auth_score * 0.45))
        return TaskEvaluationResponse(
            session_id=req.session_id,
            task_id=req.micro_task.task_id,
            task_score=0,
            combined_trust_score=combined,
            recommendation="reject",
            recommendation_label=RECOMMENDATION_LABELS["reject"],
            strengths=["未检测到有效的实质性作答内容。"],
            gaps_and_red_flags=[
                "候选人未对初始模板进行实质性修改或直接提交了空白答卷。",
                "未能通过微工位实操印证简历中声称的核心工程能力。",
            ],
            rubric_breakdown=[
                RubricScoreItem(
                    criterion=c,
                    score=0,
                    comment="未提交有效作答内容，该维度计 0 分。",
                )
                for c in req.micro_task.evaluation_rubric
            ],
            hiring_manager_verdict=(
                f"候选人 {req.candidate_name} 在 5 分钟微工位实操中未提供有效解答，"
                f"结合此前简历真实度评分（{baseline_auth_score} 分），无法验证其核心技术声明，建议淘汰或要求补充现场白板考核。"
            ),
            follow_up_questions=[
                "是什么原因导致未能完成本次 5 分钟微工位排查任务？",
                "请口头复盘简历中最具代表性的一次线上故障排查全过程。",
            ],
        )

    claims_context = ""
    effective_claims = prior_claims or req.claims or []
    if effective_claims:
        lines = [
            f"- [{c.status}] {c.claim_summary}（核验分析：{c.reasoning}）"
            for c in effective_claims[:6]
        ]
        claims_context = "\n".join(lines)
    else:
        claims_context = "（无前置声明明细）"

    system_prompt = """你是「职真 (ZhiZhen)」企业级招聘终审评估官。
你需要根据候选人在 5 分钟微工位实战任务中的作答质量，结合其前置简历核验结果，给出客观、严苛、可追溯的录用建议报告。

评分规则：
- task_score (0-100)：严格依据微工位 evaluation_rubric 逐项打分，检查作答是否真正具备生产级工程深度，而非空泛套话。
- combined_trust_score (0-100)：综合可信度 ≈ 前置简历真实度 * 0.45 + 微工位实测分 * 0.55。
- recommendation：
  - "strong_hire"：综合可信度 >= 75 且实测分 >= 70，工程实力扎实可印证简历；
  - "proceed_with_caution"：综合可信度 48-74 或简历存在夸大但具备一定实操潜力，需技术面深度追问；
  - "reject"：综合可信度 < 48 或实测分 < 45，明显存在简历注水且无法通过基础实战验证。

必须严格输出合法 JSON 对象：
{
  "task_score": 0到100整数,
  "combined_trust_score": 0到100整数,
  "recommendation": "strong_hire | proceed_with_caution | reject",
  "recommendation_label": "建议推进录用 | 谨慎复核面试 | 存在高风险，建议淘汰",
  "strengths": ["实测亮点1", "实测亮点2"],
  "gaps_and_red_flags": ["暴露短板或风险点1", "暴露短板或风险点2"],
  "rubric_breakdown": [
    {
      "criterion": "对应评分维度名称",
      "score": 0到100整数,
      "comment": "针对该维度的具体评语"
    }
  ],
  "hiring_manager_verdict": "120-180字简体中文给用人经理的终审决策建议",
  "follow_up_questions": ["终面追问1", "终面追问2", "终面追问3"]
}

所有输出必须使用简体中文，保持企业背调报告的客观、专业、严谨风格。"""

    rubric_text = "\n".join(f"{i+1}. {r}" for i, r in enumerate(req.micro_task.evaluation_rubric))
    instructions_text = "\n".join(f"{i+1}. {ins}" for i, ins in enumerate(req.micro_task.instructions))

    user_prompt = f"""【候选人】{req.candidate_name}
【目标岗位】{req.target_role or "目标岗位"}
【前置简历真实度评分】{baseline_auth_score} / 100
【前置简历核验风险明细】
{claims_context}

【微工位实战任务】
标题：{req.micro_task.title}
场景：{req.micro_task.scenario}
任务要求：
{instructions_text}

评分标准：
{rubric_text}

【初始模板】
{starter}

【候选人提交作答（用时 {req.time_spent_seconds} 秒 / 时限 {req.micro_task.time_limit_seconds} 秒）】
{submission}

请严格按 JSON 格式返回终审评估结果。"""

    raw = await _call_deepseek_json(system_prompt=system_prompt, user_prompt=user_prompt, temperature=0.2)
    return _normalize_evaluation_response(raw=raw, req=req, baseline_auth_score=baseline_auth_score)
