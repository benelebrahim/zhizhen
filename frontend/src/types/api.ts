export type ClaimCategory = "experience" | "skills" | "metrics" | "education";
export type ClaimStatus = "verified" | "needs_probing" | "high_risk";
export type RecommendationType =
  | "strong_hire"
  | "proceed_with_caution"
  | "reject";

export interface HealthResponse {
  status: string;
  deepseek_configured: boolean;
  vpn_required: boolean;
}

export interface DemoPresetResponse {
  candidate_name: string;
  target_role: string;
  job_description: string;
  resume_text: string;
}

export interface ClaimItem {
  id: string;
  category: ClaimCategory;
  claim_summary: string;
  verbatim_quote: string;
  status: ClaimStatus;
  reasoning: string;
  interview_question: string;
}

export interface MicroTask {
  task_id: string;
  title: string;
  scenario: string;
  instructions: string[];
  starter_content: string;
  time_limit_seconds: number;
  evaluation_rubric: string[];
}

export interface AuditResponse {
  session_id: string;
  candidate_name: string;
  target_role: string;
  authenticity_score: number;
  executive_summary: string;
  claims: ClaimItem[];
  micro_task: MicroTask;
  extracted_resume_text?: string;
}

export interface TaskEvaluationRequest {
  session_id: string;
  candidate_name: string;
  target_role: string;
  micro_task: MicroTask;
  candidate_submission: string;
  time_spent_seconds: number;
  audit_authenticity_score?: number;
  claims?: ClaimItem[];
}

export interface RubricScoreItem {
  criterion: string;
  score: number;
  comment: string;
}

export interface TaskEvaluationResponse {
  session_id: string;
  task_id: string;
  task_score: number;
  combined_trust_score: number;
  recommendation: RecommendationType;
  recommendation_label: string;
  strengths: string[];
  gaps_and_red_flags: string[];
  rubric_breakdown: RubricScoreItem[];
  hiring_manager_verdict: string;
  follow_up_questions: string[];
}

export type WorkflowStage = 1 | 2 | 3 | 4;
