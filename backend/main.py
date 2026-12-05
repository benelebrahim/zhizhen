"""FastAPI entry point for 职真 (ZhiZhen) enterprise hiring verification backend."""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from backend.config import CORS_ORIGINS, is_deepseek_configured
from backend.schemas import (
    AuditResponse,
    DemoPresetResponse,
    HealthResponse,
    TaskEvaluationRequest,
    TaskEvaluationResponse,
)
from backend.sample_data import get_demo_preset
from backend.services.deepseek_service import audit_resume, evaluate_micro_task
from backend.services.pdf_parser import extract_text_from_upload

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

app = FastAPI(
    title="职真 (ZhiZhen) 企业级 AI 招聘真实性核验引擎",
    version="1.0.0",
    description="智联招聘企业赛道反简历注水审计与 5 分钟微工位实战测评后端 API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS or ["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lightweight in-memory session cache so /api/evaluate-task can look up prior audit score/claims
AUDIT_SESSIONS: dict[str, AuditResponse] = {}


@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        deepseek_configured=is_deepseek_configured(),
        vpn_required=False,
    )


@app.get("/api/demo-preset", response_model=DemoPresetResponse)
async def demo_preset() -> DemoPresetResponse:
    return get_demo_preset()


@app.post("/api/audit", response_model=AuditResponse)
async def audit_candidate_resume(
    resume_file: Optional[UploadFile] = File(default=None),
    resume_text: Optional[str] = Form(default=None),
    job_description: str = Form(default=""),
    target_role: str = Form(default=""),
) -> AuditResponse:
    extracted_text = ""

    if resume_file is not None and (resume_file.filename or "").strip():
        extracted_text = await extract_text_from_upload(resume_file)
    elif resume_text and resume_text.strip():
        extracted_text = resume_text.strip()

    if not extracted_text:
        raise HTTPException(
            status_code=400,
            detail="请上传简历文件（.pdf / .txt）或粘贴简历文本后再发起核验。",
        )

    result = await audit_resume(
        resume_text=extracted_text,
        job_description=job_description,
        target_role=target_role,
    )

    AUDIT_SESSIONS[result.session_id] = result
    return result


@app.post("/api/evaluate-task", response_model=TaskEvaluationResponse)
async def evaluate_candidate_task(payload: TaskEvaluationRequest) -> TaskEvaluationResponse:
    prior_session = AUDIT_SESSIONS.get(payload.session_id)

    baseline_score = (
        payload.audit_authenticity_score
        if payload.audit_authenticity_score is not None
        else (prior_session.authenticity_score if prior_session else 55)
    )
    prior_claims = payload.claims or (prior_session.claims if prior_session else None)

    return await evaluate_micro_task(
        req=payload,
        baseline_auth_score=baseline_score,
        prior_claims=prior_claims,
    )
