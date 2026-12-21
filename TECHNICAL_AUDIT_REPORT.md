# 职真 (ZhiZhen) — Factual Technical Audit Report (OPC 3.0 Zhaopin Submission)

> All findings below are grounded strictly in the current repository source code (`c:\Users\DeLL\zhizhen`). Items not implemented in code are explicitly separated under **Stubbed / Planned / Not Implemented**.

---

## 1. Exact Tech Stack & Dependencies

### Frontend (`frontend/package.json`)
- **Framework:** Next.js `^16.5.0` (App Router, `reactStrictMode: true`, `poweredByHeader: false` in `frontend/next.config.mjs`) — *note: `README.md` still refers to "Next.js 14", while the actual installed version is `16.5.0`.*
- **UI & Runtime Libraries:** React `^18.3.1`, React DOM `^18.3.1`, TypeScript `^5.6.3`, Tailwind CSS `^3.4.15`, PostCSS `^8.4.49`, Autoprefixer `^10.4.20`.
- **Utility Packages:** `lucide-react` `^0.460.0` (plus local SVG icons in `frontend/src/components/Icons.tsx`), `qrcode-generator` `^2.0.4` (for client-side QR generation of phone-camera pairing links).
- **Zero-CDN / Zero-Google-Fonts Compliance:** Verified zero references to Google Fonts, jsDelivr, unpkg, or cdnjs across `frontend/src/`. System font stacks and locally bundled static guide videos (`frontend/public/videos/assessment-guide-zh.mp4`, `frontend/public/videos/assessment-guide-en.mp4`) are served directly from `frontend/public/`.

### Backend (`backend/requirements.txt`)
- **Framework & Server:** FastAPI `>=0.115.0`, Uvicorn `[standard] >=0.32.0`, Pydantic `>=2.9.0`.
- **AI & Parsing Libraries:** `openai>=1.55.0` (`AsyncOpenAI`), `pymupdf>=1.24.0` (`import fitz`), `python-multipart>=0.0.12`, `python-dotenv>=1.0.1`.
- **Testing:** `pytest>=8.3.0`, `httpx>=0.27.0` (used via FastAPI `TestClient`).

### Database & Persistence
- **Implemented & Working:** **No SQL or NoSQL database** (no PostgreSQL, SQLite, MySQL, MongoDB, or Redis). Persistence uses a thread-safe (`threading.RLock`) local JSON store (`SessionStore` in `backend/session_store.py`, lines 191–396) writing atomically (`*.json.tmp` + `os.replace`) to `backend/data/sessions.json` (overridable via `ZHIZHEN_SESSIONS_PATH`). Binary media is stored on local disk under `backend/data/recordings/` and `backend/data/attachments/`.
- **Ephemeral In-Memory State (`backend/main.py`, lines 113–121):** `AUDIT_SESSIONS` (legacy V1 cache) and `PHONE_CAMERA_ROOMS` (WebRTC signaling + HTTP JPEG/PCM relay buffers, 1-hour TTL).

### Containerization & Hosting Configuration
- **Dockerfiles (Implemented):**
  - `Dockerfile.backend`: `python:3.11-slim`, installs `backend/requirements.txt`, creates `/app/backend/data/recordings` and `/app/backend/data/attachments`, launches `uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}`.
  - `Dockerfile.frontend`: 3-stage `node:20-alpine` build; takes `ARG NEXT_PUBLIC_API_BASE_URL` before `npm run build` and starts Next.js on `0.0.0.0:${PORT:-3000}`.
- **Active Hosting Config:** No `vercel.json`, `railway.json`, `railway.toml`, or Aliyun ECS manifests are committed. `backend/main.py` (lines 105–110) contains explicit startup logic for **Railway** persistent volumes mounted at `/app/backend/data`.
- **Deployed URLs in Config/README:** **None** are hardcoded in `README.md`, `HANDOFF.md`, `.env.example`, or Dockerfiles (all default to `127.0.0.1:8000` / `localhost:3000`).

---

## 2. Active AI Models & APIs

- **Active Provider:** DeepSeek only (`DEEPSEEK_BASE_URL`, default `https://api.deepseek.com` in `backend/config.py`, line 15).
- **Active Model:** `deepseek-flash` (default in `backend/config.py`, line 17, and `backend/services/deepseek_service.py`, line 323, overridable via `DEEPSEEK_MODEL`).
- **SDK & Transport:** `openai.AsyncOpenAI` called exclusively through `_call_deepseek_json()` in `backend/services/deepseek_service.py` (lines 315–385):
  - `response_format={"type": "json_object"}`
  - `timeout=60s` (`DEEPSEEK_TIMEOUT_SECONDS`), SDK `max_retries=0`, plus 1 manual retry after `1.5s` on timeout/connection/429/5xx errors.
  - Explicit bilingual HTTP `502` handling for DeepSeek `401` (invalid key) and `402` (insufficient balance).
- **LLM Call Sites (all inside `backend/services/deepseek_service.py`):**
  1. `audit_resume()` (lines 555–676) — `temperature=0.2`
  2. `generate_bilingual_work_samples()` (lines 1345–1655) — `temperature=0.35` (batch) or `0.4` (single slot)
  3. `evaluate_micro_task()` (lines 1846–1997) — `temperature=0.2`
- **Not Implemented / Absent:** No Qwen/DashScope, OpenAI GPT, Claude, Gemini, OCR, or embedding/vector-search APIs are integrated anywhere in the codebase.

---

## 3. End-to-End Working Features & User Flow

### A. Implemented & Working

#### Recruiter Portal (`/recruiter`, `/recruiter/[sessionId]`)
1. **Session List & Management (`frontend/src/components/recruiter/RecruiterWorkbench.tsx`):**
   - `/` redirects to `/recruiter` (`frontend/src/app/page.tsx`).
   - Starts completely empty (`[]`), displays KPI strip (Total / Audited / Active / Completed), real-time search by candidate name/role/session ID, single-session delete (`DELETE /api/sessions/{id}`), and bulk clear-all (`DELETE /api/sessions`).
   - Polls active candidate sessions every `5s` when status is `published`, `reading`, `answering`, or `in_progress`.
2. **CV & JD Ingestion (`frontend/src/components/recruiter/NewCandidateDrawer.tsx`, `backend/services/pdf_parser.py`):**
   - Accepts `.pdf` / `.txt` uploads (`<= 10 MB`) or pasted resume text + target role + JD, plus a one-click bilingual **Fill Demo Data** button (`GET /api/demo-preset`).
   - Rejects unsupported extensions, empty files, oversized files, corrupted PDFs, password-protected PDFs, and scanned image-only PDFs with bilingual `400` errors.
   - Runs `POST /api/audit` then persists the session via `POST /api/sessions`.
3. **Tab 1 — Evidence Audit (`frontend/src/components/recruiter/EvidenceAuditTab.tsx`):**
   - Side-by-side original resume text and 4–6 structured claim verification cards (`high_risk`, `needs_probing`, `verified`) across categories (`experience`, `skills`, `metrics`, `education`).
   - Clicking a card or highlighted quote scrolls and pulses the exact matched quote in the resume; includes filter tabs, engineering reasoning, and one-click copy of follow-up interview questions.
4. **Tab 2 — Work Sample Studio (`frontend/src/components/recruiter/WorkSampleStudioTab.tsx`):**
   - Curates `1–3` bilingual (`zh` + `en`) <=5-minute tasks across 4 adaptive formats: `job_simulation`, `multi_select`, `structured_qa`, and `code_edit` (`is_coding_jd()` automatically blocks spontaneous `code_edit` for non-coding roles).
   - Supports AI batch generation (`count=1..3`), preserving recruiter-authored slots while AI-filling open slots (`preserve_existing=true`), optional recruiter custom prompt steering (`custom_prompt`), single-slot regeneration, manual editing/approval (`PUT`), slot deletion (`DELETE`), and attaching up to `8` reference files (`<= 15 MB` each across images, PDFs, Office docs, code/data files, archives).
   - Publishing (`POST /api/sessions/{id}/publish`) locks `published_samples` and generates the candidate link `/assess/{sessionId}`.
5. **Tab 3 — Final & Integrity Report (`frontend/src/components/recruiter/FinalHiringReportTab.tsx`):**
   - Displays combined trust score ring, hiring recommendation, strengths/gaps, rubric breakdown, candidate transcript, phase-tagged anti-cheat audit summary & chronological timeline (`[2-Min Reading]` / `[5-Min Answering]`), recruiter-only HTML5 `<video controls>` playback + download of the candidate's camera+audio recording, and `@media print` PDF export (`window.print()`).

#### Candidate Portal (`/assess/[sessionId]`, `/phone-camera/[sessionId]`)
1. **Strict Zero-Leak Lobby (`frontend/src/components/candidate/CandidateAssessmentRoom.tsx`):**
   - `GET /api/sessions/{id}/candidate` returns only candidate name, role, sample count, and timer limits—never audit scores, claims, rubrics, or task text before starting.
   - Displays localized instructional walkthrough video (`/videos/assessment-guide-{zh,en}.mp4`).
   - **Mandatory Camera Gate:** Requires either PC webcam+microphone (`getUserMedia`, fallback to video-only) **or** QR-paired smartphone camera (`/phone-camera/[sessionId]`, `frontend/src/components/candidate/PhoneCameraClient.tsx`) via WebRTC with automatic HTTP JPEG frame + 16 kHz mono int16 PCM audio relay fallback.
2. **Fullscreen & Sequential 2+5 Minute Assessment:**
   - Clicking **Begin Assessment** invokes `requestFullscreen()` synchronously before `POST /candidate/begin`, starting server-timestamped `02:00` read-only review (`reading`) followed by `05:00` editable `answering` (`POST /candidate/start-answering`), with drift-resistant `Date.now()` countdowns.
   - Forward-only sample switching (`POST /candidate/next-sample`) permanently closes/burns the skipped slot (`switches_remaining = (total_samples - 1) - active_slot_index`).
   - Floating movable corner camera overlay (`frontend/src/components/CandidateCameraOverlay.tsx`) with live `REC` pill; continuous `MediaRecorder` recording (`300 kbps` video, `64 kbps` audio, `2s` timeslice).
3. **Real-Time Proctoring & Candidate-Visible Alerts (`frontend/src/hooks/useProctoringMonitor.ts`):**
   - Active across both `reading` and `answering` phases: tracks tab switches (`visibilitychange`), window blur + privacy shield, copy/cut/paste blocking (right-click context menu is silently prevented without triggering a false copy-paste alert), DevTools shortcuts, screenshot/print shortcuts (`PrintScreen`, `Win/Cmd+Shift+S/3/4/5`, WeChat `Alt+A`, QQ `Ctrl+Alt+A`, `Ctrl+P/S`), split-screen shrink, `navigator.mediaDevices.getDisplayMedia` interception, `abnormal_text_burst` (`>60 chars` in `<=500 ms`), fullscreen exit (with non-dismissible return-to-fullscreen bar), and camera disconnect.
   - Displays a sanitized alert count/history to the candidate without exposing recruiter risk labels.
4. **Submission & Locked Receipt:**
   - Stops `MediaRecorder` (3s safety timeout), uploads recording to `POST /candidate/recording` (non-blocking on upload failure so answers are never lost), submits answers to `POST /candidate/submit` (409 on duplicate), exits fullscreen, stops media tracks, and renders a locked receipt (`status === "completed"`).

### B. Stubbed / Planned / Not Implemented (Honest Gaps)
- **No Batch Matching Endpoints:** `/api/match` and `/api/match-all` do **not** exist; auditing is strictly one candidate per `POST /api/audit` + `POST /api/sessions` flow.
- **No Authentication, RBAC, or Multi-Tenant Isolation:** Recruiter routes (`/recruiter`, `/api/sessions`, `DELETE /api/sessions`) have no login, JWT, API key guard, or employer/org scoping.
- **No Code Execution Sandbox:** `code_edit` submissions are graded solely by DeepSeek static rubric review—code is never compiled or executed against unit tests.
- **No AI Parsing of Recruiter Work-Sample Attachments:** Attachments uploaded in Work Sample Studio are served to candidates as reference files, not extracted into DeepSeek prompts or auto-injected into the code editor.
- **No Scanned-PDF OCR:** Image-only PDFs are rejected with HTTP `400` rather than OCR'd.
- **No Relational DB / Multi-Replica State Sharing:** `sessions.json` and in-memory `PHONE_CAMERA_ROOMS` / `AUDIT_SESSIONS` require a single backend instance with a persistent volume.
- **Mainland China WebRTC STUN Caveat:** `frontend/src/components/candidate/CandidateAssessmentRoom.tsx` (lines 919–922) and `frontend/src/components/candidate/PhoneCameraClient.tsx` (lines 95–98) configure `stun:stun.cloudflare.com:3478` and `stun:stun.l.google.com:19302` for P2P WebRTC; inside Mainland China without VPN, `stun.l.google.com` may fail, in which case the built-in HTTP JPEG/PCM relay fallback handles transport automatically.
- **No LLM Token/Cost Telemetry or Rate Limiting:** `_call_deepseek_json()` discards `response.usage`; no per-user quotas or rate limiters are implemented.

---

## 4. Core API Endpoints & Verification Logic

### Active FastAPI Routes (27 Total in `backend/main.py`)

| Group | Method & Route | Purpose |
| :--- | :--- | :--- |
| **Frozen V1** | `GET /api/health` | Health status, `deepseek_configured`, `vpn_required: false` |
| | `GET /api/demo-preset?lang=zh\|en` | Built-in bilingual demo CV + JD |
| | `POST /api/audit` | Parse PDF/TXT/text + run DeepSeek resume audit (`AuditResponse`) |
| | `POST /api/evaluate-task` | Standalone V1 micro-task evaluation (`TaskEvaluationResponse`) |
| **Recruiter** | `GET /api/sessions` | List session summaries sorted by `updated_at` desc |
| | `POST /api/sessions` | Persist new audited session to `sessions.json` |
| | `GET /api/sessions/{id}/recruiter` | Full recruiter record + recomputed `integrity_summary` |
| | `DELETE /api/sessions` | Clear all sessions, recordings, attachments & `AUDIT_SESSIONS` |
| | `DELETE /api/sessions/{id}` | Delete single session and its files (`404` if missing) |
| | `POST /api/sessions/{id}/work-samples/generate` | AI-generate 1–3 bilingual samples (batch, open slots, or single slot) |
| | `PUT /api/sessions/{id}/work-samples/{slot}` | Create/edit/approve work sample (`0\|1\|2`) |
| | `DELETE /api/sessions/{id}/work-samples/{slot}` | Delete slot (requires keeping >=1 sample) |
| | `POST /api/sessions/{id}/publish` | Lock 1–3 approved samples & return `/assess/{id}` |
| | `GET /api/sessions/{id}/recruiter/recording` | Recruiter-only `FileResponse` streaming saved webcam video |
| **Attachments** | `POST /api/sessions/{id}/work-samples/attachments` | Upload reference attachment (`<=15 MB`, max 8/sample) |
| | `DELETE /api/sessions/{id}/work-samples/attachments/{att_id}` | Delete work-sample attachment |
| | `GET /api/sessions/{id}/recruiter/attachments/{att_id}` | Recruiter attachment download/inline view |
| | `GET /api/sessions/{id}/candidate/attachments/{att_id}` | Candidate attachment view (only for active slot during active phase) |
| **Candidate** | `GET /api/sessions/{id}/candidate` | Security-sanitized view (lobby / active single slot / locked receipt) |
| | `POST /api/sessions/{id}/candidate/begin` | Enter `reading` phase (`120s`) on Slot 0 |
| | `POST /api/sessions/{id}/candidate/start-answering` | Unlock `answering` phase (`300s`) |
| | `POST /api/sessions/{id}/candidate/next-sample` | Burn current slot & advance sequentially |
| | `POST /api/sessions/{id}/candidate/telemetry` | Log proctoring event (supports `sendBeacon` / JSON / text) |
| | `POST /api/sessions/{id}/candidate/submit` | Format/score submission, run evaluation, lock `completed` (`409` on repeat) |
| | `POST /api/sessions/{id}/candidate/recording` | Upload `video/webm` or `video/mp4` (`<=50 MB`) |
| **Phone Cam** | `POST /api/sessions/{id}/phone-camera/rooms` | Create token-authenticated 1-hour pairing room |
| | `GET` / `POST /api/phone-camera/{room}/state`, `/signal`, `/frame`, `/audio` | WebRTC SDP/ICE signaling + HTTP JPEG/PCM relay fallback |

### Citation-Locking / Verbatim Grounding Logic
Implemented as a **best-effort post-processing grounder** (not a hard-reject gate) in two layers:
1. **Backend (`ground_verbatim_quote()` in `backend/services/deepseek_service.py`, lines 238–280):**
   - Strips outer quotes; returns immediately if exact contiguous substring exists in `resume_text`.
   - Else tries whitespace-flexible regex (`\s+` between tokens) and returns the exact slice from `resume_text`.
   - Else compares against every line and `。；;`-split clause (`>=8 chars`) via `difflib.SequenceMatcher`; accepts the best match if `ratio >= 0.45`.
   - **Limitation:** If no segment reaches `0.45`, it returns the raw LLM quote string rather than dropping the claim.
2. **Frontend (`buildHighlightedSegments()` in `frontend/src/components/recruiter/EvidenceAuditTab.tsx`, lines 79–146):**
   - Performs exact `sourceText.indexOf(quote)` matching, resolves overlaps prioritizing the selected claim, and only highlights exact matches (unmatched quotes remain visible on the claim card without an inline highlight).

### Candidate Scoring & Anti-Cheat Risk Calculation
1. **Resume Authenticity Score (`0–100`):** Generated by DeepSeek using prompt-specified weights (`35%` Engineering First-Principles, `30%` Quantitative Metric Plausibility, `20%` Ownership Scope Coherence, `15%` Role Fit & Evidence Completeness; clamped `0–100`, default `55` on parse failure).
2. **Work Sample Score (`task_score`, `0–100`):**
   - **Empty / Unmodified Starter Code:** Short-circuits in `_build_empty_evaluation()` (`backend/services/deepseek_service.py`, lines 1785–1860) → `task_score = 0`, `combined_trust_score = round(authenticity * 0.45)`, `recommendation = "reject"` (zero LLM call).
   - **`multi_select` Hybrid Deterministic Anchor (lines 2052–2107, 1674–1676):** Exact option set match = `1.0`; strict non-empty subset of correct options = `0.5 × (|picked| / |correct|)`; any wrong option = `0.0`. Objective score is blended **`75%` deterministic accuracy + `25%` DeepSeek rationale score**.
   - **`job_simulation` / `structured_qa` / `code_edit`:** Scored `0–100` by DeepSeek against the sample's `evaluation_criteria` + `grading_notes`.
3. **Combined Trust Score & Recommendation (lines 1678–1691):**
   - Formula: `combined_trust_score = round(authenticity_score * 0.45 + task_score * 0.55)` (overrides LLM output if it deviates by `>15` points or whenever a deterministic anchor is present).
   - Thresholds: `strong_hire` (`combined >= 75` and `task >= 70`), `proceed_with_caution` (`combined >= 48` and `task >= 45`), else `reject`.
4. **Anti-Cheat Risk Escalation (`compute_integrity_summary()` in `backend/session_store.py`, lines 136–188):**
   - **`high_risk`:** `tab_switch >= 2` OR `total_away_sec >= 15` OR `paste >= 1` OR `abnormal_text_burst >= 1` OR `devtools >= 1` OR `screenshot >= 1` OR `screen_share >= 1` OR `split_screen >= 2` OR `camera_disconnect >= 1` OR `fullscreen_exit >= 2`.
   - **`suspicious`:** `tab_switch == 1` OR `window_blur >= 2` OR `copy >= 1` OR `split_screen == 1` OR `fullscreen_exit == 1`.
   - **`clean`:** Otherwise. *(Note: `integrity_risk` is reported separately and does not mathematically deduct from `combined_trust_score`.)*

---

## 5. Data, Fixtures & Tests

- **Sample JD & Resume Fixture (`backend/sample_data.py`):** 1 bilingual demo preset (`林子轩` / `Alex Lin` for *Senior Backend & AI Application Architect*), containing a realistic JD and a deliberately inflated resume (e.g., 10M QPS solo, 500k single-node MySQL write TPS with InnoDB disabled + HD video blobs, 2-node Redis Sentinel split-brain immunity, 15ms 0%-hallucination regex RAG).
- **Fallback Work-Sample Templates (`backend/services/deepseek_service.py`, lines 694–1024):** Hardcoded bilingual fallbacks for coding and non-coding roles across `job_simulation`, `code_edit`, `multi_select`, and `structured_qa` when LLM fields are missing/malformed.
- **Seed Scripts / Evaluation Datasets / Benchmarks:** **None exist in the repository.** `backend/data/` is gitignored and starts empty by design.
- **Automated Test Suite (`backend/tests/test_smoke.py`):**
  - **29 pytest test cases** (run on this audit: **`28 passed, 1 skipped` in `6.02s`**).
  - Covers V1 frozen endpoints, corrupt/oversized PDF rejection, JSON fence extraction, exact/fuzzy quote grounding, malformed LLM resilience, dual-portal security boundaries (zero leak of audit/rubric/risk/recordings to candidate routes), 1/2/3-sample lifecycle, all 4 work-sample formats, telemetry escalation, recording upload/streaming, attachment security, batch AI generation with `preserve_existing`, and session deletion/clear-all.
  - The 1 skipped test (`test_live_deepseek_audit_smoke`) runs only when `RUN_LIVE_DEEPSEEK_TEST=1` is set; all 28 default tests mock `_call_deepseek_json`.
  - **No logged LLM accuracy/latency benchmark results** and **no frontend automated test suite** (`jest`/`vitest`/`playwright`) exist in the repo.

---

## 6. Cost / Usage Mechanics in Code

Every LLM invocation flows through `_call_deepseek_json()` (`backend/services/deepseek_service.py`, lines 315–385) using `deepseek-flash` in JSON mode:

| Workflow Stage | Endpoint / Trigger | DeepSeek API Calls | Notes |
| :--- | :--- | :---: | :--- |
| **1. Resume Audit** | `POST /api/audit` → `audit_resume()` | **1** | Input: target role + JD + full extracted CV text. Output: summary, 4–6 grounded claims, V1 micro-task. |
| **2. Work Sample Generation** | `POST /api/sessions/{id}/work-samples/generate` | **1** (batch) | Generates `1–3` bilingual (`zh`+`en`) work samples in a **single** JSON call. `+1` call per optional single-slot regeneration or subsequent `preserve_existing` fill. (`0` calls if recruiter writes custom samples manually.) |
| **3. Candidate Evaluation** | `POST /api/sessions/{id}/candidate/submit` (or `POST /api/evaluate-task`) | **1** (or **0** if empty) | Input: prior claims digest + rubric + candidate transcript. Short-circuits with **0 LLM calls** if submission is empty or identical to `starter_code`. |
| **Transient Retry Overhead** | Inside `_call_deepseek_json()` | Up to **2x** per failed call | 1 automatic retry (`1.5s` delay) on timeout/connection/429/5xx. |

- **Typical End-to-End Consumption per Candidate:** **3 DeepSeek API calls** (Audit + 1 Batch Work-Sample Generation + 1 Final Evaluation), or **2 calls** if the recruiter authors custom tasks / the candidate submits an empty answer.
- **Unimplemented Metering:** `response.usage` (`prompt_tokens`, `completion_tokens`, `total_tokens`) is **not currently read, stored, or logged** in `deepseek_service.py` or `SessionRecord`.
