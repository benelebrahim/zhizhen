"""Smoke and resilience tests for 职真 (ZhiZhen) backend API."""

from __future__ import annotations

import os
from unittest.mock import AsyncMock, patch

import fitz
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.deepseek_service import extract_json_object, ground_verbatim_quote

client = TestClient(app)


def _make_pdf_bytes(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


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
    # Whitespace variation should snap back to exact substring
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
    # Verify at least majority of verbatim quotes match exactly in resume text
    exact_matches = sum(1 for c in data["claims"] if c["verbatim_quote"] in preset["resume_text"])
    assert exact_matches >= len(data["claims"]) - 1
