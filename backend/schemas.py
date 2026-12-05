"""Locked Pydantic v2 API schemas for 职真 (ZhiZhen)."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = "ok"
    deepseek_configured: bool
    vpn_required: bool = False


class DemoPresetResponse(BaseModel):
    candidate_name: str
    target_role: str
    job_description: str
    resume_text: str


class ClaimItem(BaseModel):
    id: str
    category: Literal["experience", "skills", "metrics", "education"]
    claim_summary: str
    verbatim_quote: str
    status: Literal["verified", "needs_probing", "high_risk"]
    reasoning: str
    interview_question: str


class MicroTask(BaseModel):
    task_id: str
    title: str
    scenario: str
    instructions: list[str]
    starter_content: str
    time_limit_seconds: int = Field(default=300, ge=60, le=1800)
    evaluation_rubric: list[str]


class AuditResponse(BaseModel):
    session_id: str
    candidate_name: str
    target_role: str
    authenticity_score: int = Field(ge=0, le=100)
    executive_summary: str
    claims: list[ClaimItem]
    micro_task: MicroTask
    extracted_resume_text: str = ""


class TaskEvaluationRequest(BaseModel):
    session_id: str
    candidate_name: str = "候选人"
    target_role: str = ""
    micro_task: MicroTask
    candidate_submission: str
    time_spent_seconds: int = Field(default=0, ge=0)
    audit_authenticity_score: Optional[int] = Field(default=None, ge=0, le=100)
    claims: Optional[list[ClaimItem]] = None


class RubricScoreItem(BaseModel):
    criterion: str
    score: int = Field(ge=0, le=100)
    comment: str


class TaskEvaluationResponse(BaseModel):
    session_id: str
    task_id: str
    task_score: int = Field(ge=0, le=100)
    combined_trust_score: int = Field(ge=0, le=100)
    recommendation: Literal["strong_hire", "proceed_with_caution", "reject"]
    recommendation_label: str
    strengths: list[str]
    gaps_and_red_flags: list[str]
    rubric_breakdown: list[RubricScoreItem]
    hiring_manager_verdict: str
    follow_up_questions: list[str]
