"""Smoke, sequential 2+5 lifecycle, adaptive formats, anti-cheat telemetry & security boundary tests for 职真 (ZhiZhen)."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Generator
from unittest.mock import AsyncMock, patch

import fitz
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.deepseek_service import (
    extract_json_object,
    ground_verbatim_quote,
    is_coding_jd,
)
from backend.session_store import session_store

client = TestClient(app)


@pytest.fixture(autouse=True)
def isolated_session_store(tmp_path: Path) -> Generator[Path, None, None]:
    """Isolate every test to a fresh non-existent temporary sessions.json file."""
    temp_store_file = tmp_path / "sessions.json"
    session_store.set_file_path(temp_store_file)
    try:
        yield temp_store_file
    finally:
        session_store.set_file_path(None)


def _make_pdf_bytes(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _sample_audit_dict(session_id: str = "audit-session-001") -> dict:
    return {
        "session_id": session_id,
        "candidate_name": "林子轩",
        "target_role": "高级后端架构师",
        "authenticity_score": 36,
        "executive_summary": "SECRET_EXEC_SUMMARY_MARKER: 单机 MySQL 50万 TPS 违背工程物理极限。",
        "claims": [
            {
                "id": "claim-1",
                "category": "metrics",
                "claim_summary": "SECRET_CLAIM_MARKER: 声称单机 MySQL 50 万写入 TPS",
                "verbatim_quote": "SECRET_VERBATIM_QUOTE_MARKER: 将单机 MySQL 写入吞吐量提升至 50 万 TPS",
                "status": "high_risk",
                "reasoning": "SECRET_REASONING_MARKER: 关闭 InnoDB 事务并存高清视频无法达到 50 万 TPS。",
                "interview_question": "SECRET_QUESTION_MARKER: 请还原压测硬件配置与连接池参数。",
            }
        ],
        "micro_task": {
            "task_id": "task-1",
            "title": "数据库写入性能与一致性纠偏",
            "scenario": "线上订单库高并发写入排障",
            "instructions": ["定位反模式", "给出修正方案"],
            "starter_content": "# 初始模板\n",
            "time_limit_seconds": 300,
            "evaluation_rubric": ["SECRET_LEGACY_RUBRIC_MARKER"],
        },
        "extracted_resume_text": "SECRET_RESUME_RAW_TEXT: 姓名：林子轩，将单机 MySQL 写入吞吐量提升至 50 万 TPS。",
    }


def _mock_generated_adaptive_samples() -> dict:
    return {
        "work_samples": [
            {
                "slot_index": 0,
                "task_format": "code_edit",
                "zh": {
                    "topic_tag": "代码纠偏 · 并发安全",
                    "title": "SECRET_SLOT0_TITLE_ZH: 修复库存超卖缺陷",
                    "scenario": "扣减库存函数并发下出现负数库存。",
                    "instructions": ["改为原子条件更新", "确保游标关闭"],
                    "questions": [],
                    "starter_code": "def deduct(conn, item_id, qty):\n    # TODO: fix race\n    return True\n",
                },
                "en": {
                    "topic_tag": "Code Fix · Concurrency",
                    "title": "SECRET_SLOT0_TITLE_EN: Fix Inventory Overselling Bug",
                    "scenario": "Inventory deduction goes negative under concurrent requests.",
                    "instructions": ["Use atomic conditional UPDATE", "Close cursor safely"],
                    "questions": [],
                    "starter_code": "def deduct(conn, item_id, qty):\n    # TODO: fix race\n    return True\n",
                },
                "correct_option_ids": {},
                "grading_notes": "SECRET_GRADING_NOTES_0",
                "evaluation_criteria": ["SECRET_RUBRIC_CRITERION_0"],
            },
            {
                "slot_index": 1,
                "task_format": "multi_select",
                "zh": {
                    "topic_tag": "多项选择 · 高可用架构",
                    "title": "SECRET_SLOT1_TITLE_ZH: 缓存击穿与哨兵仲裁决策",
                    "scenario": "热点 Key 过期导致数据库飙高，团队拟部署 2 节点哨兵。",
                    "instructions": ["完成以下 2 道选择题"],
                    "questions": [
                        {
                            "id": "q1",
                            "prompt": "防止热点 Key 击穿的有效措施是？",
                            "selection_mode": "multiple",
                            "options": [
                                {"id": "A", "label": "Singleflight 互斥合并回源"},
                                {"id": "B", "label": "关闭 InnoDB 事务"},
                                {"id": "C", "label": "逻辑过期异步刷新"},
                                {"id": "D", "label": "所有 Key 同一时刻过期"},
                            ],
                            "include_rationale": False,
                        },
                        {
                            "id": "q2",
                            "prompt": "2 节点 Redis Sentinel 能否避免脑裂？",
                            "selection_mode": "single",
                            "options": [
                                {"id": "A", "label": "能，开启 AOF 即可"},
                                {"id": "B", "label": "不能，至少需 3 个奇数节点形成多数派"},
                                {"id": "C", "label": "能，同机部署即可"},
                                {"id": "D", "label": "不能，因为默认同步阻塞复制"},
                            ],
                            "include_rationale": True,
                        },
                    ],
                    "starter_code": "",
                },
                "en": {
                    "topic_tag": "Multi-Select · High Availability",
                    "title": "SECRET_SLOT1_TITLE_EN: Cache Stampede & Sentinel Quorum",
                    "scenario": "Hot-key expiry spikes DB CPU; a 2-node Sentinel cluster is proposed.",
                    "instructions": ["Complete the 2 questions below"],
                    "questions": [
                        {
                            "id": "q1",
                            "prompt": "Which TWO prevent hot-key cache stampede?",
                            "selection_mode": "multiple",
                            "options": [
                                {"id": "A", "label": "Singleflight request coalescing"},
                                {"id": "B", "label": "Disable InnoDB transactions"},
                                {"id": "C", "label": "Logical expiry with async refresh"},
                                {"id": "D", "label": "Expire all keys together"},
                            ],
                            "include_rationale": False,
                        },
                        {
                            "id": "q2",
                            "prompt": "Can 2-node Redis Sentinel prevent split-brain?",
                            "selection_mode": "single",
                            "options": [
                                {"id": "A", "label": "Yes with AOF"},
                                {"id": "B", "label": "No, requires >=3 odd nodes for quorum"},
                                {"id": "C", "label": "Yes on a single VM"},
                                {"id": "D", "label": "No due to sync replication"},
                            ],
                            "include_rationale": True,
                        },
                    ],
                    "starter_code": "",
                },
                "correct_option_ids": {"q1": ["A", "C"], "q2": ["B"]},
                "grading_notes": "SECRET_GRADING_NOTES_1",
                "evaluation_criteria": ["SECRET_RUBRIC_CRITERION_1"],
            },
            {
                "slot_index": 2,
                "task_format": "structured_qa",
                "zh": {
                    "topic_tag": "结构化简答 · 线上止损",
                    "title": "SECRET_SLOT2_TITLE_ZH: 下游超时连锁故障快速止损",
                    "scenario": "下游服务响应恶化至 2s，上游线程池迅速耗尽。",
                    "instructions": ["用 1-3 句要点简答"],
                    "questions": [
                        {"id": "q1", "prompt": "列出两项最快止损措施", "placeholder": "1-3 句话…"},
                        {"id": "q2", "prompt": "列出两个恢复验证指标", "placeholder": "1-3 句话…"},
                    ],
                    "starter_code": "",
                },
                "en": {
                    "topic_tag": "Short Q&A · Incident Containment",
                    "title": "SECRET_SLOT2_TITLE_EN: Downstream Timeout Containment",
                    "scenario": "Downstream latency hits 2s and saturates upstream worker pools.",
                    "instructions": ["Answer concisely in 1-3 sentences"],
                    "questions": [
                        {"id": "q1", "prompt": "Name two immediate containment actions", "placeholder": "1-3 sentences…"},
                        {"id": "q2", "prompt": "Name two recovery verification metrics", "placeholder": "1-3 sentences…"},
                    ],
                    "starter_code": "",
                },
                "correct_option_ids": {},
                "grading_notes": "SECRET_GRADING_NOTES_2",
                "evaluation_criteria": ["SECRET_RUBRIC_CRITERION_2"],
            },
        ]
    }


def _create_and_publish_session(lang: str = "zh") -> str:
    audit_payload = _sample_audit_dict(f"sess-{lang}")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "林子轩" if lang == "zh" else "Alex Lin",
            "target_role": "高级后端架构师" if lang == "zh" else "Senior Backend Architect",
            "job_description": "SECRET_JD_MARKER: MySQL + Redis + Python microservices",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": lang,
        },
    )
    assert create_resp.status_code == 200
    session_id = create_resp.json()["session_id"]

    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=_mock_generated_adaptive_samples()),
    ):
        gen_resp = client.post(
            f"/api/sessions/{session_id}/work-samples/generate",
            json={"lang": lang},
        )
    assert gen_resp.status_code == 200
    assert len(gen_resp.json()["work_samples"]) == 3

    for slot in (0, 1, 2):
        acc = client.put(
            f"/api/sessions/{session_id}/work-samples/{slot}",
            json={"accepted": True},
        )
        assert acc.status_code == 200

    pub = client.post(f"/api/sessions/{session_id}/publish")
    assert pub.status_code == 200
    assert pub.json()["status"] == "published"
    return session_id


# ============================================================================
# Frozen V1 Contract Tests (Preserved)
# ============================================================================


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert isinstance(data["deepseek_configured"], bool)
    assert data["vpn_required"] is False


def test_demo_preset_endpoint() -> None:
    resp = client.get("/api/demo-preset")
    assert resp.status_code == 200
    data = resp.json()
    assert data["candidate_name"] == "林子轩"
    assert "目标" not in data["target_role"]
    assert len(data["job_description"]) > 100
    assert "1000 万 QPS" in data["resume_text"]


def test_audit_rejects_empty_input() -> None:
    resp = client.post(
        "/api/audit",
        data={"target_role": "后端工程师", "job_description": "熟悉 Python"},
    )
    assert resp.status_code == 400
    assert "简历" in resp.json()["detail"]


def test_audit_rejects_corrupt_pdf() -> None:
    resp = client.post(
        "/api/audit",
        data={"target_role": "后端工程师", "job_description": "熟悉 Python"},
        files={"resume_file": ("broken.pdf", b"%PDF-corrupt-binary-garbage", "application/pdf")},
    )
    assert resp.status_code == 400
    assert "PDF" in resp.json()["detail"]


def test_audit_rejects_oversized_file() -> None:
    oversized = b"A" * (10 * 1024 * 1024 + 128)
    resp = client.post(
        "/api/audit",
        data={"target_role": "后端工程师", "job_description": "熟悉 Python"},
        files={"resume_file": ("huge.txt", oversized, "text/plain")},
    )
    assert resp.status_code == 400
    assert "10 MB" in resp.json()["detail"]


def test_extract_json_object_handles_markdown_fences() -> None:
    fenced = '这是核验结果：\n```json\n{"authenticity_score": 42, "candidate_name": "张三"}\n```\n请查收。'
    parsed = extract_json_object(fenced)
    assert parsed["authenticity_score"] == 42
    assert parsed["candidate_name"] == "张三"


def test_ground_verbatim_quote_exact_and_fuzzy() -> None:
    resume = "姓名：林子轩\n项目一：独立从 0 到 1 架构了日均 1000 万 QPS 的分布式微服务中台，系统 SLA 达到 99.999%。"
    snapped = ground_verbatim_quote("独立从0到1架构了日均1000万QPS的分布式微服务中台", resume)
    assert snapped in resume
    assert "1000 万 QPS" in snapped


def test_audit_with_mocked_deepseek_and_pdf_upload() -> None:
    sample_resume = "Name: Zhang Wei\nExperience: Built distributed backend handling 10M QPS with single MySQL instance."
    pdf_bytes = _make_pdf_bytes(sample_resume)

    mock_payload = {
        "candidate_name": "Zhang Wei",
        "target_role": "Senior Backend Engineer",
        "authenticity_score": 38,
        "executive_summary": "存在明显吞吐量夸大风险，单机 MySQL 无法支撑 10M QPS。",
        "claims": [
            {
                "id": "claim-1",
                "category": "metrics",
                "claim_summary": "声称单机 MySQL 支撑 10M QPS",
                "verbatim_quote": "Built distributed backend handling 10M QPS with single MySQL instance.",
                "status": "high_risk",
                "reasoning": "单机 MySQL 受限于 CPU、锁争用与网络栈，无法达到千万级 QPS。",
                "interview_question": "请说明当时数据库硬件规格、缓存命中率以及压测工具口径。",
            }
        ],
        "micro_task": {
            "task_id": "task-1",
            "title": "高并发数据库与缓存架构纠偏",
            "scenario": "线上核心订单库写入延迟飙升，需要你在 5 分钟内指出架构瓶颈并给出修正设计。",
            "instructions": ["指出单机 MySQL 瓶颈", "设计缓存与分库分表方案"],
            "starter_content": "# 请写出排查思路与修正方案\n",
            "time_limit_seconds": 300,
            "evaluation_rubric": ["原理准确性", "方案可落地性"],
        },
    }

    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_payload),
    ):
        resp = client.post(
            "/api/audit",
            data={"target_role": "Senior Backend Engineer", "job_description": "MySQL + Redis"},
            files={"resume_file": ("resume.pdf", pdf_bytes, "application/pdf")},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["candidate_name"] == "Zhang Wei"
    assert body["authenticity_score"] == 38
    assert len(body["claims"]) == 1
    assert body["claims"][0]["verbatim_quote"] in body["extracted_resume_text"]
    assert body["micro_task"]["time_limit_seconds"] == 300


def test_audit_resilient_on_malformed_llm_output() -> None:
    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value={"claims": "not-a-list", "authenticity_score": "invalid"}),
    ):
        resp = client.post(
            "/api/audit",
            data={
                "resume_text": "姓名：李明\n3年 Python 后端开发经验，负责接口维护。",
                "target_role": "后端工程师",
                "job_description": "熟悉 FastAPI",
            },
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["candidate_name"] == "李明"
    assert 0 <= body["authenticity_score"] <= 100
    assert len(body["claims"]) >= 1
    assert body["micro_task"]["time_limit_seconds"] == 300


def test_evaluate_task_with_mocked_deepseek() -> None:
    mock_eval = {
        "task_score": 78,
        "combined_trust_score": 65,
        "recommendation": "proceed_with_caution",
        "recommendation_label": "谨慎复核面试",
        "strengths": ["准确指出单机 MySQL 事务日志瓶颈", "给出了合理的 Redis 哨兵最少 3 节点拓扑"],
        "gaps_and_red_flags": ["对简历中 1000 万 QPS 口径仍未给出合理解释"],
        "rubric_breakdown": [
            {"criterion": "工程原理准确性", "score": 82, "comment": "基础扎实"},
            {"criterion": "方案可落地性", "score": 74, "comment": "缺少具体降级阈值"},
        ],
        "hiring_manager_verdict": "候选人具备中等偏上的后端排障能力，但简历存在显著包装成分，建议复试深挖。",
        "follow_up_questions": ["请解释简历中 50 万 TPS 的真实压测背景。"],
    }

    payload = {
        "session_id": "test-session-1",
        "candidate_name": "林子轩",
        "target_role": "高级后端工程师",
        "audit_authenticity_score": 48,
        "time_spent_seconds": 195,
        "candidate_submission": "1. 不应关闭 InnoDB 事务，视频应存对象存储 OSS；2. Redis 哨兵至少 3 节点奇数部署避免脑裂。",
        "micro_task": {
            "task_id": "task-1",
            "title": "数据库与缓存架构纠偏",
            "scenario": "线上故障排查",
            "instructions": ["指出错误", "给出修正"],
            "starter_content": "# 初始模板",
            "time_limit_seconds": 300,
            "evaluation_rubric": ["工程原理准确性", "方案可落地性"],
        },
    }

    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_eval),
    ):
        resp = client.post("/api/evaluate-task", json=payload)

    assert resp.status_code == 200
    data = resp.json()
    assert data["session_id"] == "test-session-1"
    assert data["task_score"] == 78
    assert data["recommendation"] == "proceed_with_caution"
    assert len(data["rubric_breakdown"]) == 2


# ============================================================================
# V3 Sequential 2+5 Min Flow, Adaptive Formats & Anti-Cheat Telemetry Tests
# ============================================================================


def test_empty_sessions_on_fresh_store(isolated_session_store: Path) -> None:
    assert not isolated_session_store.exists()
    resp = client.get("/api/sessions")
    assert resp.status_code == 200
    assert resp.json() == []


def test_published_lobby_leaks_zero_sample_content_or_audit_data() -> None:
    """Requirement 8.1: GET /api/sessions/{id}/candidate in published state leaks ZERO sample text/titles/questions."""
    session_id = _create_and_publish_session("zh")

    lobby_resp = client.get(f"/api/sessions/{session_id}/candidate")
    assert lobby_resp.status_code == 200
    lobby_json = lobby_resp.json()
    raw_text = lobby_resp.text

    assert lobby_json == {
        "session_id": session_id,
        "status": "published",
        "candidate_name": "林子轩",
        "target_role": "高级后端架构师",
        "total_samples": 3,
        "reading_limit_sec": 120,
        "answer_limit_sec": 300,
    }
    assert "work_samples" not in lobby_json
    assert "work_sample" not in lobby_json

    forbidden_markers = [
        "SECRET_SLOT0_TITLE",
        "SECRET_SLOT1_TITLE",
        "SECRET_SLOT2_TITLE",
        "SECRET_EXEC_SUMMARY_MARKER",
        "SECRET_CLAIM_MARKER",
        "SECRET_VERBATIM_QUOTE_MARKER",
        "SECRET_RUBRIC_CRITERION",
        "SECRET_GRADING_NOTES",
        "correct_option_ids",
        "integrity_summary",
    ]
    for marker in forbidden_markers:
        assert marker not in raw_text


def test_sequential_begin_next_sample_and_start_answering_lifecycle() -> None:
    """Requirements 8.2 & 8.3: begin -> reading (slot 0, 120s); next-sample -> burns slot, resets reading; >slot 2 -> 400; start-answering -> 300s."""
    session_id = _create_and_publish_session("zh")

    # 1. Begin -> enters reading on slot 0 (120s)
    begin_resp = client.post(f"/api/sessions/{session_id}/candidate/begin")
    assert begin_resp.status_code == 200
    b_data = begin_resp.json()
    assert b_data["status"] == "reading"
    assert b_data["phase"] == "reading"
    assert b_data["active_slot_index"] == 0
    assert b_data["trials_used"] == 1
    assert b_data["switches_remaining"] == 2
    assert 1 <= b_data["phase_remaining_sec"] <= 120
    assert b_data["work_sample"]["slot_index"] == 0
    assert b_data["work_sample"]["task_format"] == "code_edit"
    # Verify Slot 1 and Slot 2 titles are NOT leaked while on Slot 0
    assert "SECRET_SLOT1_TITLE" not in begin_resp.text
    assert "SECRET_SLOT2_TITLE" not in begin_resp.text
    assert "correct_option_ids" not in begin_resp.text
    assert "evaluation_criteria" not in begin_resp.text

    first_started_at = b_data["phase_started_at"]

    # 2. Switch to Sample #2 (slot 1) during reading -> burns slot 0, resets reading
    next1 = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert next1.status_code == 200
    n1_data = next1.json()
    assert n1_data["status"] == "reading"
    assert n1_data["phase"] == "reading"
    assert n1_data["active_slot_index"] == 1
    assert n1_data["trials_used"] == 2
    assert n1_data["switches_remaining"] == 1
    assert n1_data["phase_started_at"] >= first_started_at
    assert n1_data["work_sample"]["slot_index"] == 1
    assert n1_data["work_sample"]["task_format"] == "multi_select"
    # Burned Slot 0 and unrevealed Slot 2 are NOT in payload
    assert "SECRET_SLOT0_TITLE" not in next1.text
    assert "SECRET_SLOT2_TITLE" not in next1.text

    # 3. Start answering on slot 1 -> transitions reading -> answering (300s)
    ans_resp = client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    assert ans_resp.status_code == 200
    ans_data = ans_resp.json()
    assert ans_data["status"] == "answering"
    assert ans_data["phase"] == "answering"
    assert ans_data["active_slot_index"] == 1
    assert 295 <= ans_data["phase_remaining_sec"] <= 300

    # Calling start-answering again when already answering must reject with 400 (cannot reset 5-min timer)
    repeat_ans = client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    assert repeat_ans.status_code == 400

    # 4. Skip during answering to Sample #3 (slot 2) -> burns slot 1, resets back to fresh 2-min reading!
    next2 = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert next2.status_code == 200
    n2_data = next2.json()
    assert n2_data["status"] == "reading"
    assert n2_data["phase"] == "reading"
    assert n2_data["active_slot_index"] == 2
    assert n2_data["trials_used"] == 3
    assert n2_data["switches_remaining"] == 0
    assert n2_data["work_sample"]["slot_index"] == 2
    assert n2_data["work_sample"]["task_format"] == "structured_qa"

    # 5. Advancing past slot 2 MUST return 400
    past_end = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert past_end.status_code == 400


def test_anti_cheat_telemetry_across_phases_and_strict_candidate_omission() -> None:
    """Requirement 8.4: telemetry records across reading & answering, escalates integrity_risk to high_risk, exposed to recruiter only."""
    session_id = _create_and_publish_session("zh")
    client.post(f"/api/sessions/{session_id}/candidate/begin")

    # Record violations during 2-min READING phase
    for payload in (
        {
            "event_type": "tab_hidden",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000001000,
        },
        {
            "event_type": "tab_returned",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000009000,
            "duration_away_ms": 8000,
        },
        {
            "event_type": "copy_attempt",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000010000,
            "char_count": 42,
        },
    ):
        r = client.post(f"/api/sessions/{session_id}/candidate/telemetry", json=payload)
        assert r.status_code == 200
        assert r.json()["recorded"] is True

    # Transition to ANSWERING phase and record paste_attempt + second tab switch
    client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    for payload in (
        {
            "event_type": "paste_attempt",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000020000,
            "char_count": 180,
        },
        {
            "event_type": "tab_hidden",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000025000,
        },
        {
            "event_type": "tab_returned",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000034000,
            "duration_away_ms": 9000,
        },
    ):
        r = client.post(f"/api/sessions/{session_id}/candidate/telemetry", json=payload)
        assert r.status_code == 200

    # Candidate endpoint MUST NOT expose integrity_summary or integrity_events
    cand_resp = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_resp.status_code == 200
    assert "integrity_summary" not in cand_resp.json()
    assert "integrity_events" not in cand_resp.json()
    assert "high_risk" not in cand_resp.text

    # Recruiter endpoint MUST expose complete integrity_summary escalated to "high_risk"
    rec_resp = client.get(f"/api/sessions/{session_id}/recruiter")
    assert rec_resp.status_code == 200
    integ = rec_resp.json()["integrity_summary"]
    assert integ is not None
    assert integ["integrity_risk"] == "high_risk"
    assert integ["tab_switch_count"] == 2
    assert integ["total_away_sec"] == 17.0
    assert integ["copy_attempt_count"] == 1
    assert integ["paste_attempt_count"] == 1
    assert integ["reading_phase_events"]["tab_switch_count"] == 1
    assert integ["reading_phase_events"]["copy_attempt_count"] == 1
    assert integ["answering_phase_events"]["tab_switch_count"] == 1
    assert integ["answering_phase_events"]["paste_attempt_count"] == 1
    assert len(integ["events"]) == 6


def test_screenshot_attempt_escalates_high_risk_in_reading_and_answering_and_omitted_from_candidate() -> None:
    """Single screenshot_attempt in reading or answering escalates integrity_risk to high_risk and stays hidden from candidate."""
    session_id = _create_and_publish_session("en")
    client.post(f"/api/sessions/{session_id}/candidate/begin")

    # 1. Single screenshot_attempt during 2-Min Reading phase -> immediate high_risk escalation
    r_read = client.post(
        f"/api/sessions/{session_id}/candidate/telemetry",
        json={
            "event_type": "screenshot_attempt",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000101000,
            "detail": "PrintScreen",
        },
    )
    assert r_read.status_code == 200
    assert r_read.json() == {"recorded": True, "total_events": 1}

    # Candidate endpoint exposes only sanitized candidate_alerts (no risk score, count summary, or recruiter detail)
    cand_reading = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_reading.status_code == 200
    assert "screenshot_attempt_count" not in cand_reading.text
    assert "PrintScreen" not in cand_reading.text
    assert "integrity_summary" not in cand_reading.json()
    assert "integrity_risk" not in cand_reading.text
    assert "high_risk" not in cand_reading.text
    assert [(a["event_type"], a["phase"]) for a in cand_reading.json()["candidate_alerts"]] == [
        ("screenshot_attempt", "reading"),
    ]

    rec_reading = client.get(f"/api/sessions/{session_id}/recruiter").json()
    integ_reading = rec_reading["integrity_summary"]
    assert integ_reading["integrity_risk"] == "high_risk"
    assert integ_reading["screenshot_attempt_count"] == 1
    assert integ_reading["reading_phase_events"]["screenshot_attempt_count"] == 1
    assert integ_reading["answering_phase_events"]["screenshot_attempt_count"] == 0

    # Recruiter session list summary also reflects high_risk
    summaries = client.get("/api/sessions").json()
    assert summaries[0]["integrity_risk"] == "high_risk"

    # 2. Second screenshot_attempt during 5-Min Answering phase
    client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    r_ans = client.post(
        f"/api/sessions/{session_id}/candidate/telemetry",
        json={
            "event_type": "screenshot_attempt",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000125000,
            "detail": "Alt+A",
        },
    )
    assert r_ans.status_code == 200
    assert r_ans.json() == {"recorded": True, "total_events": 2}

    cand_ans = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_ans.status_code == 200
    assert "screenshot_attempt_count" not in cand_ans.text
    assert "Alt+A" not in cand_ans.text
    assert "integrity_summary" not in cand_ans.json()
    assert "integrity_risk" not in cand_ans.text
    assert [(a["event_type"], a["phase"]) for a in cand_ans.json()["candidate_alerts"]] == [
        ("screenshot_attempt", "reading"),
        ("screenshot_attempt", "answering"),
    ]

    rec_ans = client.get(f"/api/sessions/{session_id}/recruiter").json()
    integ_ans = rec_ans["integrity_summary"]
    assert integ_ans["integrity_risk"] == "high_risk"
    assert integ_ans["screenshot_attempt_count"] == 2
    assert integ_ans["reading_phase_events"]["screenshot_attempt_count"] == 1
    assert integ_ans["answering_phase_events"]["screenshot_attempt_count"] == 1
    assert [(e["phase"], e["event_type"], e["detail"]) for e in integ_ans["events"]] == [
        ("reading", "screenshot_attempt", "PrintScreen"),
        ("answering", "screenshot_attempt", "Alt+A"),
    ]


@pytest.mark.parametrize(
    ("target_slot", "expected_fmt", "submit_body"),
    [
        (
            0,
            "code_edit",
            {
                "task_format": "code_edit",
                "candidate_answer": (
                    "def deduct(conn, item_id, qty):\n"
                    "    with conn.cursor() as cur:\n"
                    "        cur.execute('UPDATE inventory SET stock = stock - %s WHERE id = %s AND stock >= %s', (qty, item_id, qty))\n"
                    "        conn.commit()\n"
                    "        return cur.rowcount == 1\n"
                ),
                "elapsed_sec": 140,
                "lang": "zh",
            },
        ),
        (
            1,
            "multi_select",
            {
                "task_format": "multi_select",
                "structured_answer": {
                    "selections": {"q1": ["A", "C"], "q2": ["B"]},
                    "rationales": {"q2": "Sentinel 至少需要 3 个奇数节点达成多数派仲裁。"},
                },
                "elapsed_sec": 95,
                "lang": "zh",
            },
        ),
        (
            2,
            "structured_qa",
            {
                "task_format": "structured_qa",
                "structured_answer": {
                    "answers": {
                        "q1": "立即收紧下游超时至 200ms 并开启熔断降级返回兜底缓存。",
                        "q2": "观察上游线程池活跃队列归零及接口 P99 延迟恢复至 50ms 内。",
                    }
                },
                "elapsed_sec": 160,
                "lang": "en",
            },
        ),
    ],
)
def test_structured_submissions_across_all_three_formats_and_409_duplicate_guard(
    target_slot: int,
    expected_fmt: str,
    submit_body: dict,
) -> None:
    """Requirement 8.5: Structured submission across multi_select, structured_qa, and code_edit + 409 duplicate guard."""
    session_id = _create_and_publish_session(submit_body["lang"])
    client.post(f"/api/sessions/{session_id}/candidate/begin")

    for _ in range(target_slot):
        sw = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
        assert sw.status_code == 200

    ans_state = client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    assert ans_state.status_code == 200
    assert ans_state.json()["work_sample"]["task_format"] == expected_fmt

    mock_eval = {
        "task_score": 88,
        "combined_trust_score": 65,
        "recommendation": "proceed_with_caution",
        "recommendation_label": "Proceed with Caution" if submit_body["lang"] == "en" else "谨慎复核面试",
        "strengths": ["Accurate concise remediation"],
        "gaps_and_red_flags": ["Resume metrics still need live interview probing"],
        "rubric_breakdown": [{"criterion": "Core Accuracy", "score": 88, "comment": "Solid"}],
        "hiring_manager_verdict": "Strong practical task execution.",
        "follow_up_questions": ["Explain failover edge cases."],
    }
    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_eval),
    ):
        sub_resp = client.post(
            f"/api/sessions/{session_id}/candidate/submit",
            json=submit_body,
        )

    assert sub_resp.status_code == 200
    assert sub_resp.json() == {"submitted": True}

    # Duplicate submit MUST return 409 Conflict
    dup_resp = client.post(
        f"/api/sessions/{session_id}/candidate/submit",
        json=submit_body,
    )
    assert dup_resp.status_code == 409

    # Candidate endpoint after completion returns ONLY {session_id, status: "completed", target_role}
    cand_done = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_done.status_code == 200
    assert set(cand_done.json().keys()) == {"session_id", "status", "target_role"}
    assert cand_done.json()["status"] == "completed"

    # Recruiter report unlocked with evaluation_result + integrity_summary
    rec_done = client.get(f"/api/sessions/{session_id}/recruiter").json()
    assert rec_done["status"] == "completed"
    assert rec_done["evaluation_result"]["task_score"] >= 85
    assert rec_done["integrity_summary"] is not None


def test_non_coding_role_uses_only_multi_select_and_structured_qa() -> None:
    """Section 3.3 & 3.4: Non-coding JDs (Sales, HR, PM, Marketing) never auto-generate code_edit."""
    assert is_coding_jd("企业大客户销售总监", "负责 SaaS 年度签单指标、商机推进与客户关系维护") is False
    assert is_coding_jd("高级后端开发工程师", "精通 Python、MySQL 与 Redis 分布式架构") is True

    audit_payload = _sample_audit_dict("non-coding-sess")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "王悦",
            "target_role": "企业大客户销售经理",
            "job_description": "负责华东区 KA 客户开拓、商务谈判与季度回款达成。",
            "resume_text": "姓名：王悦\n5年企业软件销售经验。",
            "audit_result": audit_payload,
            "lang": "zh",
        },
    )
    session_id = create_resp.json()["session_id"]

    # Even if LLM erroneously returns code_edit for slot 0 on a Sales JD, normalization coerces it away from code_edit
    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=_mock_generated_adaptive_samples()),
    ):
        gen_resp = client.post(
            f"/api/sessions/{session_id}/work-samples/generate",
            json={"lang": "zh"},
        )
    assert gen_resp.status_code == 200
    formats = [ws["task_format"] for ws in gen_resp.json()["work_samples"]]
    assert "code_edit" not in formats
    assert set(formats).issubset({"job_simulation", "multi_select", "structured_qa"})


def test_publish_single_work_sample_and_reject_next_sample() -> None:
    """Flexible 1-sample publish sets total_samples == 1 and rejects next-sample with 400."""
    audit_payload = _sample_audit_dict("sess-single-sample")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "周明",
            "target_role": "大客户成功经理",
            "job_description": "负责企业 SaaS 客户续约、风险预警与升级处理。",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": "zh",
        },
    )
    assert create_resp.status_code == 200
    session_id = create_resp.json()["session_id"]

    # Configure only 1 approved slot (slot 0)
    put_resp = client.put(
        f"/api/sessions/{session_id}/work-samples/0",
        json={
            "accepted": True,
            "task_format": "job_simulation",
            "title": "重点客户续约升级处理",
            "summary": "客户升级",
            "scenario": "重点客户发来邮件要求暂停下周续约签字。",
            "artifact_context": "发件人：客户 VP\n内容：连续两周导出失败，拟暂停续约。",
            "instructions": ["写出 4 句客户回复", "列出 2 项内部止损动作"],
            "response_placeholder": "请分两部分简洁作答…",
        },
    )
    assert put_resp.status_code == 200

    # Deleting the only remaining slot must be rejected with 400
    del_resp = client.delete(f"/api/sessions/{session_id}/work-samples/0")
    assert del_resp.status_code == 400

    pub_resp = client.post(f"/api/sessions/{session_id}/publish")
    assert pub_resp.status_code == 200
    assert pub_resp.json()["total_samples"] == 1

    lobby = client.get(f"/api/sessions/{session_id}/candidate").json()
    assert lobby["total_samples"] == 1

    begin = client.post(f"/api/sessions/{session_id}/candidate/begin").json()
    assert begin["total_samples"] == 1
    assert begin["trials_used"] == 1
    assert begin["switches_remaining"] == 0
    assert begin["active_slot_index"] == 0

    # Switching sample when total_samples == 1 MUST return 400
    next_resp = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert next_resp.status_code == 400


def test_publish_two_work_samples_allows_one_switch_and_rejects_second() -> None:
    """Flexible 2-sample publish allows exactly 1 switch (0 -> 1) with timer reset, then rejects 2nd switch with 400."""
    audit_payload = _sample_audit_dict("sess-two-samples")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "陈静",
            "target_role": "高级后端架构师",
            "job_description": "MySQL + Redis + Python microservices",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": "en",
        },
    )
    session_id = create_resp.json()["session_id"]

    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=_mock_generated_adaptive_samples()),
    ):
        gen_resp = client.post(
            f"/api/sessions/{session_id}/work-samples/generate",
            json={"lang": "en", "count": 2},
        )
    assert gen_resp.status_code == 200
    assert len(gen_resp.json()["work_samples"]) == 2

    for slot in (0, 1):
        acc = client.put(
            f"/api/sessions/{session_id}/work-samples/{slot}",
            json={"accepted": True},
        )
        assert acc.status_code == 200

    pub_resp = client.post(f"/api/sessions/{session_id}/publish")
    assert pub_resp.status_code == 200
    assert pub_resp.json()["total_samples"] == 2

    lobby = client.get(f"/api/sessions/{session_id}/candidate").json()
    assert lobby["total_samples"] == 2

    begin = client.post(f"/api/sessions/{session_id}/candidate/begin").json()
    assert begin["total_samples"] == 2
    assert begin["active_slot_index"] == 0
    assert begin["trials_used"] == 1
    assert begin["switches_remaining"] == 1
    started_0 = begin["phase_started_at"]

    # Enter answering on slot 0, then switch to slot 1 -> resets back to reading with fresh timer
    client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    sw1 = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert sw1.status_code == 200
    sw1_data = sw1.json()
    assert sw1_data["status"] == "reading"
    assert sw1_data["phase"] == "reading"
    assert sw1_data["total_samples"] == 2
    assert sw1_data["active_slot_index"] == 1
    assert sw1_data["trials_used"] == 2
    assert sw1_data["switches_remaining"] == 0
    assert sw1_data["phase_started_at"] >= started_0
    assert 1 <= sw1_data["phase_remaining_sec"] <= 120

    # Second switch MUST fail with 400
    sw2 = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert sw2.status_code == 400


def test_job_simulation_validates_sanitizes_and_evaluates_cleanly() -> None:
    """job_simulation sample preserves artifact_context/response_placeholder for candidate, strips rubric, and grades cleanly."""
    audit_payload = _sample_audit_dict("sess-job-sim")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "Alex Chen",
            "target_role": "Customer Operations Lead",
            "job_description": "Manage enterprise client escalations, SLA triage, and renewal retention.",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": "en",
        },
    )
    session_id = create_resp.json()["session_id"]

    put_resp = client.put(
        f"/api/sessions/{session_id}/work-samples/0",
        json={
            "accepted": True,
            "task_format": "job_simulation",
            "zh": {
                "topic_tag": "实战模拟 · 客户升级",
                "title": "重点客户续约前紧急投诉回复",
                "scenario": "重点客户因连续两周导出失败要求暂停续约。",
                "artifact_context": "【邮件】周一看板连续失败，准备评估备选供应商。",
                "instructions": ["写出专业回复邮件", "列出 2 项内部止损动作"],
                "response_placeholder": "请分两部分作答…",
                "questions": [],
                "starter_code": "",
            },
            "en": {
                "topic_tag": "Day-1 Simulation · Escalation",
                "title": "At-Risk Enterprise Renewal Escalation",
                "scenario": "A key client threatens to pause renewal after two export outages.",
                "artifact_context": "[Inbox] Monday export failed twice; evaluating competitors.",
                "instructions": ["Draft a 4-sentence reply", "List 2 same-day internal actions"],
                "response_placeholder": "Write client reply + 2 internal actions…",
                "questions": [],
                "starter_code": "",
            },
            "evaluation_criteria": ["SECRET_SIM_RUBRIC_ONLY_RECRUITER"],
            "grading_notes": "SECRET_SIM_GRADING_NOTE",
        },
    )
    assert put_resp.status_code == 200
    assert put_resp.json()["work_sample"]["task_format"] == "job_simulation"

    assert client.post(f"/api/sessions/{session_id}/publish").status_code == 200

    begin_resp = client.post(f"/api/sessions/{session_id}/candidate/begin")
    assert begin_resp.status_code == 200
    b_json = begin_resp.json()
    ws = b_json["work_sample"]
    assert ws["task_format"] == "job_simulation"
    assert "[Inbox] Monday export failed twice" in ws["en"]["artifact_context"]
    assert ws["en"]["response_placeholder"] == "Write client reply + 2 internal actions…"
    assert "SECRET_SIM_RUBRIC_ONLY_RECRUITER" not in begin_resp.text
    assert "SECRET_SIM_GRADING_NOTE" not in begin_resp.text
    assert "evaluation_criteria" not in ws

    client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    mock_eval = {
        "task_score": 90,
        "combined_trust_score": 66,
        "recommendation": "proceed_with_caution",
        "recommendation_label": "Proceed with Caution",
        "strengths": ["Direct ownership and concrete Monday workaround"],
        "gaps_and_red_flags": ["Resume metrics still need live interview probing"],
        "rubric_breakdown": [{"criterion": "Ownership & Actionability", "score": 90, "comment": "Strong reply"}],
        "hiring_manager_verdict": "Solid day-1 client communication.",
        "follow_up_questions": ["How would you prevent recurring export failures?"],
    }
    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_eval),
    ):
        sub_resp = client.post(
            f"/api/sessions/{session_id}/candidate/submit",
            json={
                "task_format": "job_simulation",
                "candidate_answer": "Dear VP, we take full ownership of the Monday export failure and have already scheduled a manual CSV delivery before 9 AM while Engineering deploys the fix. Internal actions: 1) Pair with Eng Lead for root-cause fix ETA; 2) Set automated Monday pre-flight check.",
                "structured_answer": {
                    "response": "Dear VP, we take full ownership of the Monday export failure and have already scheduled a manual CSV delivery before 9 AM while Engineering deploys the fix. Internal actions: 1) Pair with Eng Lead for root-cause fix ETA; 2) Set automated Monday pre-flight check."
                },
                "elapsed_sec": 180,
                "lang": "en",
            },
        )
    assert sub_resp.status_code == 200
    assert sub_resp.json() == {"submitted": True}

    rec = client.get(f"/api/sessions/{session_id}/recruiter").json()
    assert rec["status"] == "completed"
    assert rec["evaluation_result"]["task_score"] == 90
    assert "full ownership" in rec["candidate_answer"]


def test_candidate_alerts_returned_across_phases_without_leaking_recruiter_risk() -> None:
    """tab_hidden, screenshot_attempt, paste_attempt, window_shrunk_splitscreen surface in candidate_alerts while integrity_risk & audit stay excluded."""
    session_id = _create_and_publish_session("en")
    client.post(f"/api/sessions/{session_id}/candidate/begin")

    # Reading phase alerts: tab_hidden (+ tab_returned duration) & screenshot_attempt
    for payload in (
        {
            "event_type": "tab_hidden",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000201000,
        },
        {
            "event_type": "tab_returned",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000205000,
            "duration_away_ms": 4000,
        },
        {
            "event_type": "screenshot_attempt",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000207000,
            "detail": "PrintScreen",
        },
    ):
        r = client.post(f"/api/sessions/{session_id}/candidate/telemetry", json=payload)
        assert r.status_code == 200

    # Verify candidate_alerts persisted during reading phase
    cand_read = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_read.status_code == 200
    cr_json = cand_read.json()
    assert [(a["event_type"], a["phase"], a["duration_away_sec"]) for a in cr_json["candidate_alerts"]] == [
        ("tab_hidden", "reading", 4.0),
        ("screenshot_attempt", "reading", None),
    ]
    assert "integrity_risk" not in cand_read.text
    assert "high_risk" not in cand_read.text
    assert "integrity_summary" not in cr_json
    assert "SECRET_EXEC_SUMMARY_MARKER" not in cand_read.text

    # Answering phase alerts: paste_attempt & window_shrunk_splitscreen
    client.post(f"/api/sessions/{session_id}/candidate/start-answering")
    for payload in (
        {
            "event_type": "paste_attempt",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000220000,
            "char_count": 120,
        },
        {
            "event_type": "window_shrunk_splitscreen",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000225000,
            "detail": "Window width 700px < 75% of 1920px",
        },
    ):
        r = client.post(f"/api/sessions/{session_id}/candidate/telemetry", json=payload)
        assert r.status_code == 200

    # Candidate endpoint returns all 4 sanitized candidate_alerts across both phases, ZERO recruiter internals
    cand_ans = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_ans.status_code == 200
    ca_json = cand_ans.json()
    assert [(a["event_type"], a["phase"]) for a in ca_json["candidate_alerts"]] == [
        ("tab_hidden", "reading"),
        ("screenshot_attempt", "reading"),
        ("paste_attempt", "answering"),
        ("window_shrunk_splitscreen", "answering"),
    ]
    assert "integrity_risk" not in cand_ans.text
    assert "high_risk" not in cand_ans.text
    assert "audit_result" not in cand_ans.text
    assert "evaluation_criteria" not in cand_ans.text
    assert "SECRET_CLAIM_MARKER" not in cand_ans.text

    # Recruiter endpoint receives full integrity_summary with high_risk and split_screen_count
    rec = client.get(f"/api/sessions/{session_id}/recruiter").json()
    integ = rec["integrity_summary"]
    assert integ["integrity_risk"] == "high_risk"
    assert integ["tab_switch_count"] == 1
    assert integ["screenshot_attempt_count"] == 1
    assert integ["paste_attempt_count"] == 1
    assert integ["split_screen_count"] == 1


def test_candidate_recording_upload_recruiter_playback_and_strict_candidate_boundary() -> None:
    """Valid .webm upload populates recruiter metadata & streams 200 OK, stays hidden from candidate, rejects invalid MIME & 409 post-completion."""
    session_id = _create_and_publish_session("zh")
    client.post(f"/api/sessions/{session_id}/candidate/begin")
    client.post(f"/api/sessions/{session_id}/candidate/start-answering")

    # 1. Before upload, recruiter playback returns 404
    missing_resp = client.get(f"/api/sessions/{session_id}/recruiter/recording")
    assert missing_resp.status_code == 404

    # 2. Invalid MIME type is rejected with 400
    bad_mime = client.post(
        f"/api/sessions/{session_id}/candidate/recording",
        data={"duration_sec": "10", "mime_type": "text/plain", "lang": "en"},
        files={"recording_file": ("notes.txt", b"not-a-video", "text/plain")},
    )
    assert bad_mime.status_code == 400

    # 3. Upload valid .webm recording
    sample_webm_bytes = b"\x1a\x45\xdf\xa3" + (b"\x00\x01\x02\x03" * 256)
    upload_resp = client.post(
        f"/api/sessions/{session_id}/candidate/recording",
        data={
            "duration_sec": "142",
            "mime_type": "video/webm;codecs=vp9",
            "lang": "zh",
        },
        files={"recording_file": ("recording.webm", sample_webm_bytes, "video/webm")},
    )
    assert upload_resp.status_code == 200
    assert upload_resp.json() == {"uploaded": True}
    assert "recruiter" not in upload_resp.text
    assert "integrity_risk" not in upload_resp.text

    # 4. Recruiter session exposes full recording metadata
    rec_json = client.get(f"/api/sessions/{session_id}/recruiter").json()
    rec_meta = rec_json["recording"]
    assert rec_meta is not None
    assert rec_meta["available"] is True
    assert rec_meta["filename"] == f"{session_id}.webm"
    assert rec_meta["mime_type"] == "video/webm"
    assert rec_meta["size_bytes"] == len(sample_webm_bytes)
    assert rec_meta["duration_sec"] == 142
    assert rec_meta["uploaded_at"]

    # 5. Recruiter playback endpoint streams 200 OK with matching content
    stream_resp = client.get(f"/api/sessions/{session_id}/recruiter/recording")
    assert stream_resp.status_code == 200
    assert stream_resp.headers["content-type"].startswith("video/webm")
    assert stream_resp.content == sample_webm_bytes

    # 6. Candidate endpoint MUST NOT expose recording metadata or URL while active
    cand_active = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_active.status_code == 200
    assert "recording" not in cand_active.json()
    assert f"{session_id}.webm" not in cand_active.text
    assert "recruiter/recording" not in cand_active.text

    # 7. Complete submission, verify candidate receipt still hides recording, and duplicate upload returns 409
    mock_eval = {
        "task_score": 84,
        "combined_trust_score": 62,
        "recommendation": "proceed_with_caution",
        "recommendation_label": "谨慎复核面试",
        "strengths": ["Clear remediation"],
        "gaps_and_red_flags": ["Needs follow-up"],
        "rubric_breakdown": [{"criterion": "Accuracy", "score": 84, "comment": "Good"}],
        "hiring_manager_verdict": "Solid practical output.",
        "follow_up_questions": ["Walk through lock contention."],
    }
    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_eval),
    ):
        sub_resp = client.post(
            f"/api/sessions/{session_id}/candidate/submit",
            json={
                "task_format": "code_edit",
                "candidate_answer": "def deduct(conn, item_id, qty):\n    return True\n",
                "elapsed_sec": 120,
                "lang": "zh",
            },
        )
    assert sub_resp.status_code == 200

    cand_done = client.get(f"/api/sessions/{session_id}/candidate")
    assert cand_done.status_code == 200
    assert set(cand_done.json().keys()) == {"session_id", "status", "target_role"}
    assert "recording" not in cand_done.text

    dup_upload = client.post(
        f"/api/sessions/{session_id}/candidate/recording",
        data={"duration_sec": "10", "mime_type": "video/webm"},
        files={"recording_file": ("recording.webm", sample_webm_bytes, "video/webm")},
    )
    assert dup_upload.status_code == 409


def test_fullscreen_exited_and_camera_disconnected_telemetry_escalation() -> None:
    """fullscreen_exited (1x -> suspicious, 2x -> high_risk) and camera_disconnected (1x -> high_risk) update integrity_summary accurately."""
    # Part A: Fullscreen exit escalation (1 -> suspicious, 2 -> high_risk)
    sess_fs = _create_and_publish_session("en")
    client.post(f"/api/sessions/{sess_fs}/candidate/begin")

    r1 = client.post(
        f"/api/sessions/{sess_fs}/candidate/telemetry",
        json={
            "event_type": "fullscreen_exited",
            "phase": "reading",
            "sample_slot": 0,
            "client_ts_ms": 1700000301000,
            "detail": "Candidate exited fullscreen mode",
        },
    )
    assert r1.status_code == 200
    rec1 = client.get(f"/api/sessions/{sess_fs}/recruiter").json()["integrity_summary"]
    assert rec1["fullscreen_exit_count"] == 1
    assert rec1["camera_disconnect_count"] == 0
    assert rec1["reading_phase_events"]["fullscreen_exit_count"] == 1
    assert rec1["integrity_risk"] == "suspicious"

    client.post(f"/api/sessions/{sess_fs}/candidate/start-answering")
    r2 = client.post(
        f"/api/sessions/{sess_fs}/candidate/telemetry",
        json={
            "event_type": "fullscreen_exited",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000320000,
            "detail": "Candidate exited fullscreen mode again",
        },
    )
    assert r2.status_code == 200
    rec2 = client.get(f"/api/sessions/{sess_fs}/recruiter").json()["integrity_summary"]
    assert rec2["fullscreen_exit_count"] == 2
    assert rec2["answering_phase_events"]["fullscreen_exit_count"] == 1
    assert rec2["integrity_risk"] == "high_risk"

    # Candidate endpoint surfaces sanitized alerts without risk score
    cand_fs = client.get(f"/api/sessions/{sess_fs}/candidate")
    assert cand_fs.status_code == 200
    assert [(a["event_type"], a["phase"]) for a in cand_fs.json()["candidate_alerts"]] == [
        ("fullscreen_exited", "reading"),
        ("fullscreen_exited", "answering"),
    ]
    assert "integrity_risk" not in cand_fs.text
    assert "high_risk" not in cand_fs.text

    # Part B: Single camera_disconnected immediately escalates to high_risk
    sess_cam = _create_and_publish_session("zh")
    client.post(f"/api/sessions/{sess_cam}/candidate/begin")
    client.post(f"/api/sessions/{sess_cam}/candidate/start-answering")

    r_cam = client.post(
        f"/api/sessions/{sess_cam}/candidate/telemetry",
        json={
            "event_type": "camera_disconnected",
            "phase": "answering",
            "sample_slot": 0,
            "client_ts_ms": 1700000401000,
            "detail": "Camera video track ended",
        },
    )
    assert r_cam.status_code == 200
    rec_cam = client.get(f"/api/sessions/{sess_cam}/recruiter").json()["integrity_summary"]
    assert rec_cam["camera_disconnect_count"] == 1
    assert rec_cam["fullscreen_exit_count"] == 0
    assert rec_cam["answering_phase_events"]["camera_disconnect_count"] == 1
    assert rec_cam["integrity_risk"] == "high_risk"

    cand_cam = client.get(f"/api/sessions/{sess_cam}/candidate")
    assert cand_cam.status_code == 200
    assert [(a["event_type"], a["phase"]) for a in cand_cam.json()["candidate_alerts"]] == [
        ("camera_disconnected", "answering"),
    ]
    assert "high_risk" not in cand_cam.text


def test_work_sample_attachments_upload_and_dual_portal_security() -> None:
    """Recruiter can upload PNG/PDF/CSV attachments; candidate only accesses attachments of active slot during active assessment."""
    audit_payload = _sample_audit_dict("sess-attachments")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "林晓",
            "target_role": "数据分析师",
            "job_description": "负责业务看板分析、异常定位与 SQL/CSV 诊断。",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": "zh",
        },
    )
    assert create_resp.status_code == 200
    session_id = create_resp.json()["session_id"]

    # Reject disallowed executable file type
    bad_up = client.post(
        f"/api/sessions/{session_id}/work-samples/attachments",
        files={"file": ("malware.exe", b"MZ\x90\x00", "application/octet-stream")},
        data={"lang": "en"},
    )
    assert bad_up.status_code == 400

    # Upload PNG image, PDF, and CSV data files
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfake-png"
    pdf_bytes = b"%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF"
    csv_bytes = b"date,dau,conversion\n2026-01-01,1200,0.042\n"

    up_png = client.post(
        f"/api/sessions/{session_id}/work-samples/attachments",
        files={"file": ("dashboard.png", png_bytes, "image/png")},
        data={"lang": "zh"},
    )
    assert up_png.status_code == 200
    att_png = up_png.json()
    assert att_png["kind"] == "image"
    assert att_png["filename"] == "dashboard.png"

    up_pdf = client.post(
        f"/api/sessions/{session_id}/work-samples/attachments",
        files={"file": ("brief.pdf", pdf_bytes, "application/pdf")},
        data={"lang": "zh"},
    )
    assert up_pdf.status_code == 200
    att_pdf = up_pdf.json()
    assert att_pdf["kind"] == "pdf"

    up_csv = client.post(
        f"/api/sessions/{session_id}/work-samples/attachments",
        files={"file": ("metrics.csv", csv_bytes, "text/csv")},
        data={"lang": "zh"},
    )
    assert up_csv.status_code == 200
    att_csv = up_csv.json()
    assert att_csv["kind"] == "data"

    # Attach PNG + PDF to slot 0, CSV to slot 1
    p0 = client.put(
        f"/api/sessions/{session_id}/work-samples/0",
        json={
            "accepted": True,
            "task_format": "job_simulation",
            "title": "看板异常诊断",
            "summary": "数据分析",
            "scenario": "请结合附带截图与 PDF 说明定位本周转化率下跌原因。",
            "instructions": ["给出根因假设与排查顺序"],
            "attachments": [att_png, att_pdf],
        },
    )
    assert p0.status_code == 200
    assert len(p0.json()["work_sample"]["attachments"]) == 2

    p1 = client.put(
        f"/api/sessions/{session_id}/work-samples/1",
        json={
            "accepted": True,
            "task_format": "job_simulation",
            "title": "CSV 指标异常核查",
            "summary": "指标核查",
            "scenario": "请检查 CSV 原始数据并指出异常点。",
            "instructions": ["写出 3 条排查建议"],
            "attachments": [att_csv],
        },
    )
    assert p1.status_code == 200
    assert len(p1.json()["work_sample"]["attachments"]) == 1

    # Recruiter can fetch any attachment
    rec_png = client.get(
        f"/api/sessions/{session_id}/recruiter/attachments/{att_png['attachment_id']}"
    )
    assert rec_png.status_code == 200
    assert rec_png.content == png_bytes

    # Publish both slots
    pub = client.post(f"/api/sessions/{session_id}/publish")
    assert pub.status_code == 200

    # Candidate CANNOT access attachments in lobby (published)
    cand_lobby_att = client.get(
        f"/api/sessions/{session_id}/candidate/attachments/{att_png['attachment_id']}"
    )
    assert cand_lobby_att.status_code == 403

    # Begin assessment -> slot 0 active
    begin = client.post(f"/api/sessions/{session_id}/candidate/begin")
    assert begin.status_code == 200
    ws_active = begin.json()["work_sample"]
    assert [a["attachment_id"] for a in ws_active["attachments"]] == [
        att_png["attachment_id"],
        att_pdf["attachment_id"],
    ]

    # Candidate CAN fetch slot 0 PNG & PDF
    cand_png = client.get(
        f"/api/sessions/{session_id}/candidate/attachments/{att_png['attachment_id']}"
    )
    assert cand_png.status_code == 200
    assert cand_png.content == png_bytes

    cand_pdf = client.get(
        f"/api/sessions/{session_id}/candidate/attachments/{att_pdf['attachment_id']}"
    )
    assert cand_pdf.status_code == 200
    assert cand_pdf.content == pdf_bytes

    # Candidate CANNOT fetch unrevealed slot 1 CSV while on slot 0
    cand_csv_blocked = client.get(
        f"/api/sessions/{session_id}/candidate/attachments/{att_csv['attachment_id']}"
    )
    assert cand_csv_blocked.status_code == 404

    # Switch to slot 1 -> CSV accessible, burned slot 0 PNG now blocked
    sw = client.post(f"/api/sessions/{session_id}/candidate/next-sample")
    assert sw.status_code == 200
    assert [a["attachment_id"] for a in sw.json()["work_sample"]["attachments"]] == [
        att_csv["attachment_id"]
    ]
    assert (
        client.get(
            f"/api/sessions/{session_id}/candidate/attachments/{att_csv['attachment_id']}"
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/sessions/{session_id}/candidate/attachments/{att_png['attachment_id']}"
        ).status_code
        == 404
    )


def test_generate_multiple_ai_work_samples_preserving_recruiter_custom_slot() -> None:
    """When recruiter adds a custom work sample in slot 0, preserve_existing=True generates 2 AI samples in slots 1 & 2 simultaneously."""
    audit_payload = _sample_audit_dict("sess-preserve-custom")
    create_resp = client.post(
        "/api/sessions",
        json={
            "candidate_name": "赵阳",
            "target_role": "高级后端开发工程师",
            "job_description": "Python FastAPI + Redis + MySQL",
            "resume_text": audit_payload["extracted_resume_text"],
            "audit_result": audit_payload,
            "lang": "en",
        },
    )
    assert create_resp.status_code == 200
    session_id = create_resp.json()["session_id"]

    # Upload an attachment and save a custom work sample in slot 0
    up = client.post(
        f"/api/sessions/{session_id}/work-samples/attachments",
        files={"file": ("arch.png", b"\x89PNG\r\n\x1a\narch", "image/png")},
        data={"lang": "en"},
    )
    assert up.status_code == 200
    att = up.json()

    custom_put = client.put(
        f"/api/sessions/{session_id}/work-samples/0",
        json={
            "accepted": True,
            "source": "custom",
            "task_format": "job_simulation",
            "title": "Custom Recruiter Architecture Review",
            "summary": "Custom Slot",
            "scenario": "Inspect the attached architecture diagram and propose two failover improvements.",
            "instructions": ["List 2 concrete failover fixes"],
            "attachments": [att],
        },
    )
    assert custom_put.status_code == 200

    mock_batch = {
        "work_samples": [
            {
                "slot_index": 1,
                "task_format": "multi_select",
                "zh": {
                    "topic_tag": "缓存排查",
                    "title": "Redis 热点 Key 故障研判",
                    "scenario": "晚高峰缓存命中率跌至 60%。",
                    "instructions": [],
                    "questions": [
                        {
                            "id": "q1",
                            "prompt": "优先排查哪一项？",
                            "selection_mode": "single",
                            "options": [
                                {"id": "A", "label": "大 Key 与热点 Key"},
                                {"id": "B", "label": "重启前端"},
                                {"id": "C", "label": "修改 CSS"},
                                {"id": "D", "label": "删除日志"},
                            ],
                        }
                    ],
                },
                "en": {
                    "topic_tag": "Cache Triage",
                    "title": "Redis Hot-Key Outage Triage",
                    "scenario": "Cache hit rate dropped to 60% during peak traffic.",
                    "instructions": [],
                    "questions": [
                        {
                            "id": "q1",
                            "prompt": "What should you inspect first?",
                            "selection_mode": "single",
                            "options": [
                                {"id": "A", "label": "Hot keys and big keys"},
                                {"id": "B", "label": "Restart frontend"},
                                {"id": "C", "label": "Edit CSS"},
                                {"id": "D", "label": "Delete logs"},
                            ],
                        }
                    ],
                },
                "correct_option_ids": {"q1": ["A"]},
                "evaluation_criteria": ["Correctly prioritizes hot-key check"],
            },
            {
                "slot_index": 2,
                "task_format": "structured_qa",
                "zh": {
                    "topic_tag": "索引优化",
                    "title": "慢查询排查简答",
                    "scenario": "订单表分页查询延迟升至 3 秒。",
                    "instructions": [],
                    "questions": [
                        {"id": "q1", "prompt": "如何快速定位与优化慢查询？"}
                    ],
                },
                "en": {
                    "topic_tag": "SQL Indexing",
                    "title": "Slow Query Triage Q&A",
                    "scenario": "Order pagination latency spiked to 3s.",
                    "instructions": [],
                    "questions": [
                        {"id": "q1", "prompt": "How do you diagnose and optimize it?"}
                    ],
                },
                "evaluation_criteria": ["Uses EXPLAIN and keyset pagination"],
            },
        ]
    }

    with patch(
        "backend.services.deepseek_service._call_deepseek_json",
        new=AsyncMock(return_value=mock_batch),
    ):
        gen_more = client.post(
            f"/api/sessions/{session_id}/work-samples/generate",
            json={"lang": "en", "count": 2, "preserve_existing": True},
        )
    assert gen_more.status_code == 200
    samples = gen_more.json()["work_samples"]
    assert [ws["slot_index"] for ws in samples] == [0, 1, 2]
    # Slot 0 custom task and attachment MUST be preserved untouched
    assert samples[0]["source"] == "custom"
    assert samples[0]["accepted"] is True
    assert samples[0]["en"]["title"] == "Custom Recruiter Architecture Review"
    assert len(samples[0]["attachments"]) == 1
    assert samples[0]["attachments"][0]["attachment_id"] == att["attachment_id"]
    # Slots 1 and 2 populated by AI in the same batch
    assert samples[1]["source"] == "ai"
    assert samples[1]["en"]["title"] == "Redis Hot-Key Outage Triage"
    assert samples[2]["source"] == "ai"
    assert samples[2]["en"]["title"] == "Slow Query Triage Q&A"

    # Calling preserve_existing again when all 3 slots are full returns 400
    full_err = client.post(
        f"/api/sessions/{session_id}/work-samples/generate",
        json={"lang": "en", "count": 1, "preserve_existing": True},
    )
    assert full_err.status_code == 400


def test_delete_single_session_and_clear_all_sessions() -> None:
    """DELETE /api/sessions/{id} and DELETE /api/sessions remove sessions & media cleanly."""
    first = client.post(
        "/api/sessions",
        json={
            "candidate_name": "Candidate One",
            "target_role": "Backend Engineer",
            "job_description": "Build Go and Redis services.",
            "resume_text": "Built Go APIs with 99.9% uptime.",
            "lang": "en",
            "audit_result": _sample_audit_dict("delete-test-1"),
        },
    )
    assert first.status_code == 200
    id1 = first.json()["session_id"]

    second = client.post(
        "/api/sessions",
        json={
            "candidate_name": "Candidate Two",
            "target_role": "ML Engineer",
            "job_description": "Train inference pipelines.",
            "resume_text": "Built PyTorch serving.",
            "lang": "en",
            "audit_result": _sample_audit_dict("delete-test-2"),
        },
    )
    assert second.status_code == 200
    id2 = second.json()["session_id"]

    # Transition session 1 to reading so recording upload is permitted, then attach a dummy recording
    rec1 = session_store.get_session(id1)
    assert rec1 is not None
    session_store.save_session(rec1.model_copy(update={"status": "reading"}))

    up = client.post(
        f"/api/sessions/{id1}/candidate/recording",
        files={"recording_file": ("cam.webm", b"\x1a\x45\xdf\xa3dummy-webm", "video/webm")},
        data={"duration_sec": "12", "mime_type": "video/webm"},
    )
    assert up.status_code == 200
    rec_files = list(session_store.recordings_dir.glob(f"{id1}.*"))
    assert len(rec_files) == 1

    # Deleting a missing session returns 404
    missing = client.delete("/api/sessions/does-not-exist-xyz")
    assert missing.status_code == 404

    # Delete session 1 -> file removed and only session 2 remains
    del1 = client.delete(f"/api/sessions/{id1}")
    assert del1.status_code == 200
    assert del1.json() == {"deleted": True, "session_id": id1}
    assert list(session_store.recordings_dir.glob(f"{id1}.*")) == []

    remaining = client.get("/api/sessions").json()
    assert [s["session_id"] for s in remaining] == [id2]

    # Clear all remaining sessions -> returns 0 sessions
    cleared = client.delete("/api/sessions")
    assert cleared.status_code == 200
    assert cleared.json() == {"cleared": True, "deleted_count": 1}
    assert client.get("/api/sessions").json() == []


@pytest.mark.skipif(
    os.getenv("RUN_LIVE_DEEPSEEK_TEST") != "1",
    reason="Set RUN_LIVE_DEEPSEEK_TEST=1 to run live DeepSeek API test",
)
def test_live_deepseek_audit_smoke() -> None:
    preset = client.get("/api/demo-preset").json()
    resp = client.post(
        "/api/audit",
        data={
            "resume_text": preset["resume_text"],
            "job_description": preset["job_description"],
            "target_role": preset["target_role"],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["candidate_name"]
    assert 4 <= len(data["claims"]) <= 6
    assert data["micro_task"]["time_limit_seconds"] == 300
    exact_matches = sum(1 for c in data["claims"] if c["verbatim_quote"] in preset["resume_text"])
    assert exact_matches >= len(data["claims"]) - 1
