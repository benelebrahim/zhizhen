export type SupportedLang = "zh" | "en";

export type ClaimCategory = "experience" | "skills" | "metrics" | "education";
export type ClaimStatus = "verified" | "needs_probing" | "high_risk";
export type RecommendationType =
  | "strong_hire"
  | "proceed_with_caution"
  | "reject";

export type SessionStatus =
  | "audited"
  | "curating_samples"
  | "published"
  | "reading"
  | "answering"
  | "in_progress"
  | "completed";

export type TaskFormat =
  | "multi_select"
  | "structured_qa"
  | "code_edit"
  | "job_simulation";
export type AttachmentKind =
  | "image"
  | "pdf"
  | "document"
  | "data"
  | "archive"
  | "other";
export type SelectionMode = "single" | "multiple";
export type AssessmentPhase = "reading" | "answering";
export type IntegrityRiskLevel = "clean" | "suspicious" | "high_risk";
export type TelemetryEventType =
  | "tab_hidden"
  | "tab_returned"
  | "window_blur"
  | "copy_attempt"
  | "paste_attempt"
  | "cut_attempt"
  | "context_menu"
  | "devtools_shortcut"
  | "abnormal_text_burst"
  | "screenshot_attempt"
  | "window_shrunk_splitscreen"
  | "screen_share_attempt"
  | "fullscreen_exited"
  | "camera_disconnected"
  | "sample_switched";

// ============================================================================
// Frozen V1 Interfaces (DO NOT BREAK)
// ============================================================================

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
  lang?: SupportedLang;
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

// ============================================================================
// Dual-Portal Adaptive Work Samples, Sequential 2+5 Flow & Anti-Cheat Types
// ============================================================================

export interface WorkSampleOption {
  id: string;
  label: string;
}

export interface WorkSampleQuestion {
  id: string;
  prompt: string;
  selection_mode?: SelectionMode | null;
  options?: WorkSampleOption[];
  placeholder?: string | null;
  include_rationale?: boolean;
}

export interface WorkSampleLocaleContent {
  topic_tag?: string;
  title: string;
  summary: string;
  scenario: string;
  instructions: string[];
  questions?: WorkSampleQuestion[];
  starter_code: string;
  artifact_context?: string;
  response_placeholder?: string;
}

export type WorkSampleSlotIndex = 0 | 1 | 2;

export interface WorkSampleAttachment {
  attachment_id: string;
  filename: string;
  stored_filename?: string;
  mime_type: string;
  size_bytes: number;
  kind: AttachmentKind;
  uploaded_at: string;
}

export interface WorkSample {
  sample_id: string;
  slot_index: WorkSampleSlotIndex;
  task_format: TaskFormat;
  source: "ai" | "custom";
  accepted: boolean;
  zh: WorkSampleLocaleContent;
  en: WorkSampleLocaleContent;
  attachments?: WorkSampleAttachment[];
  evaluation_criteria: string[];
  correct_option_ids?: Record<string, string[]>;
  grading_notes?: string;
  reading_limit_sec?: number;
  time_limit_sec: number;
}

export interface CandidateWorkSample {
  sample_id: string;
  slot_index: WorkSampleSlotIndex;
  task_format: TaskFormat;
  zh: WorkSampleLocaleContent;
  en: WorkSampleLocaleContent;
  attachments?: WorkSampleAttachment[];
  reading_limit_sec: number;
  time_limit_sec: number;
}

export interface IntegrityTelemetryRequest {
  event_type: TelemetryEventType;
  phase: AssessmentPhase;
  sample_slot: WorkSampleSlotIndex;
  client_ts_ms: number;
  duration_away_ms?: number;
  char_count?: number;
  detail?: string;
}

export interface IntegrityEvent {
  event_id: string;
  event_type: TelemetryEventType;
  phase: AssessmentPhase;
  sample_slot: WorkSampleSlotIndex;
  client_ts_ms: number;
  server_ts_ms: number;
  duration_away_ms?: number | null;
  char_count?: number | null;
  detail?: string | null;
}

export interface PhaseEventCounts {
  tab_switch_count: number;
  window_blur_count: number;
  total_away_sec: number;
  copy_attempt_count: number;
  paste_attempt_count: number;
  cut_attempt_count: number;
  context_menu_count: number;
  devtools_shortcut_count: number;
  abnormal_text_burst_count: number;
  screenshot_attempt_count: number;
  split_screen_count?: number;
  screen_share_attempt_count?: number;
  fullscreen_exit_count?: number;
  camera_disconnect_count?: number;
  samples_switched_count: number;
}

export interface IntegritySummary {
  integrity_risk: IntegrityRiskLevel;
  tab_switch_count: number;
  window_blur_count: number;
  total_away_sec: number;
  copy_attempt_count: number;
  paste_attempt_count: number;
  cut_attempt_count: number;
  context_menu_count: number;
  devtools_shortcut_count: number;
  abnormal_text_burst_count: number;
  screenshot_attempt_count: number;
  split_screen_count?: number;
  screen_share_attempt_count?: number;
  fullscreen_exit_count?: number;
  camera_disconnect_count?: number;
  samples_switched_count: number;
  reading_phase_events: PhaseEventCounts;
  answering_phase_events: PhaseEventCounts;
  events: IntegrityEvent[];
}

export interface RecordingMetadata {
  available: boolean;
  filename: string;
  mime_type: string;
  size_bytes: number;
  duration_sec: number;
  uploaded_at: string;
}

export interface CandidateTelemetry {
  tab_switch_count: number;
  paste_count: number;
  pasted_char_total: number;
}

export interface SessionSummary {
  session_id: string;
  candidate_name: string;
  target_role: string;
  status: SessionStatus;
  overall_risk_score: number;
  authenticity_score: number;
  combined_trust_score?: number | null;
  recommendation?: RecommendationType | null;
  integrity_risk?: IntegrityRiskLevel | null;
  created_at: string;
  updated_at: string;
}

export interface SessionRecord {
  session_id: string;
  candidate_name: string;
  target_role: string;
  job_description: string;
  resume_text: string;
  lang: SupportedLang;
  status: SessionStatus;
  overall_risk_score: number;
  audit_result: AuditResponse;
  work_samples: WorkSample[];
  published_samples?: WorkSample[];
  total_samples?: number;
  max_selection_trials: number;
  trials_used: number;
  active_slot_index: number;
  selected_sample_id: string | null;
  phase: AssessmentPhase | null;
  phase_started_at: number | null;
  started_at: string | null;
  submitted_at: string | null;
  reading_limit_sec: number;
  time_limit_sec: number;
  candidate_answer: string | null;
  structured_answer?: Record<string, unknown> | null;
  elapsed_sec: number | null;
  telemetry: CandidateTelemetry | null;
  integrity_events: IntegrityEvent[];
  integrity_summary: IntegritySummary | null;
  recording?: RecordingMetadata | null;
  evaluation_result: TaskEvaluationResponse | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSessionRequest {
  candidate_name: string;
  target_role: string;
  job_description: string;
  resume_text: string;
  audit_result: AuditResponse;
  lang: SupportedLang;
}

export interface CreateSessionResponse {
  session_id: string;
  session: SessionRecord;
}

export interface GenerateWorkSamplesResponse {
  session_id: string;
  status: SessionStatus;
  work_samples: WorkSample[];
}

export interface UpdateWorkSampleRequest {
  accepted?: boolean;
  source?: "ai" | "custom";
  task_format?: TaskFormat;
  zh?: WorkSampleLocaleContent;
  en?: WorkSampleLocaleContent;
  attachments?: WorkSampleAttachment[];
  evaluation_criteria?: string[];
  correct_option_ids?: Record<string, string[]>;
  grading_notes?: string;
  time_limit_sec?: number;
}

export interface UpdateWorkSampleResponse {
  session_id: string;
  status: SessionStatus;
  work_sample: WorkSample;
  work_samples: WorkSample[];
}

export interface DeleteWorkSampleResponse {
  session_id: string;
  status: SessionStatus;
  work_samples: WorkSample[];
}

export interface PublishSessionResponse {
  session_id: string;
  candidate_url: string;
  status: "published";
  total_samples: number;
}

export interface CandidateLobbySessionResponse {
  session_id: string;
  status: "published";
  candidate_name: string;
  target_role: string;
  total_samples: number;
  reading_limit_sec: number;
  answer_limit_sec: number;
}

export interface CandidateAlert {
  event_type: TelemetryEventType;
  phase: AssessmentPhase;
  sample_slot?: WorkSampleSlotIndex;
  timestamp_ms: number;
  duration_away_sec?: number | null;
}

export interface CandidateActiveSessionResponse {
  session_id: string;
  status: "reading" | "answering";
  candidate_name: string;
  target_role: string;
  active_slot_index: WorkSampleSlotIndex;
  total_samples: number;
  trials_used: number;
  switches_remaining: number;
  phase: AssessmentPhase;
  phase_started_at: number;
  phase_remaining_sec: number;
  reading_limit_sec: number;
  answer_limit_sec: number;
  work_sample: CandidateWorkSample;
  candidate_alerts?: CandidateAlert[];
}

export interface CandidateCompletedSessionResponse {
  session_id: string;
  status: "completed";
  target_role: string;
}

export type CandidateSessionResponse =
  | CandidateLobbySessionResponse
  | CandidateActiveSessionResponse
  | CandidateCompletedSessionResponse;

export interface CandidateSubmitRequest {
  task_format?: TaskFormat;
  candidate_answer?: string;
  structured_answer?: Record<string, unknown>;
  elapsed_sec: number;
  lang: SupportedLang;
  telemetry?: CandidateTelemetry;
}

export interface CandidateSubmitResponse {
  submitted: true;
}

export interface CandidateRecordingUploadResponse {
  uploaded: true;
}

export interface DeleteSessionResponse {
  deleted: true;
  session_id: string;
}

export interface ClearSessionsResponse {
  cleared: true;
  deleted_count: number;
}
