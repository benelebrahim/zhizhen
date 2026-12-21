<p align="center">
  <img src="docs/images/banner.jpg" alt="ZhiZhen (职真) — 5 minutes of truth, beyond the CV" width="100%" />
</p>

<h1 align="center">职真 (ZhiZhen)</h1>

<p align="center">
  <strong>AI-powered hiring authenticity verification &amp; 5-minute practical work-sample platform.</strong><br/>
  Audit CV claims verbatim against engineering reality, run proctored day-1 work samples, and review weighted hiring &amp; integrity reports.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi" alt="FastAPI" />
  <img src="https://img.shields.io/badge/AI-DeepSeek%20Flash-426EFF?style=flat-square" alt="DeepSeek Flash" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker" alt="Docker" />
  <img src="https://img.shields.io/badge/UI-English%20%2F%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-1D4ED8?style=flat-square" alt="Bilingual EN / ZH" />
</p>

<p align="center">
  Built for the <strong>2026 Global OPC 3.0 Innovation &amp; Entrepreneurship Challenge (Season 2) — Zhaopin (智联招聘) Track</strong><br/>
  Zero-VPN Mainland China operation · Direct DeepSeek API · Zero Google Fonts / external CDNs in the app
</p>

---

## Product Tour

### Recruiter Workbench — Light &amp; Dark Themes
Full-width candidate session management with real-time search, KPI overview, authenticity score meters, integrity warning indicators, and single/bulk session deletion.

| Light Mode | Dark Mode |
| :---: | :---: |
| <img src="docs/images/recruiter-light.png" alt="Recruiter Workbench Light Mode" width="100%" /> | <img src="docs/images/recruiter-dark.png" alt="Recruiter Workbench Dark Mode" width="100%" /> |

### Verbatim Evidence Audit
Side-by-side original resume text and structured claim verification cards (`High Risk`, `Needs Probing`, `Verified`). Clicking any card or highlighted span scrolls directly to the exact quote in the source CV, with engineering reasoning and one-click interview follow-up copy.

<p align="center">
  <img src="docs/images/evidence-audit.png" alt="Evidence Audit with verbatim resume highlights" width="95%" />
</p>

### Adaptive Work Sample Studio
Generate `1–3` bilingual (`EN` / `中文`) ≤5-minute day-1 tasks grounded in the Job Description across 4 formats: **Code Edit**, **Day-1 Job Simulation**, **Multi-Select Decision**, and **Structured Short Q&amp;A**. Recruiters can steer generation with an optional prompt, preserve custom-authored slots, attach up to 8 reference files per sample (`≤15 MB` each), and lock the assessment on publish.

<p align="center">
  <img src="docs/images/work-sample-studio.png" alt="Work Sample Studio" width="95%" />
</p>

### Proctored Candidate Assessment Room
Candidates enter a strict zero-leak lobby (no audit scores, claims, or rubrics exposed), pass a mandatory camera readiness check (PC webcam **or** QR-paired smartphone camera), and complete a fullscreen two-phase assessment: **`02:00` read-only review** followed by **`05:00` editable answering** with a live corner `REC` preview and real-time proctoring alerts.

<p align="center">
  <img src="docs/images/candidate-room.png" alt="Candidate Assessment Room" width="95%" />
</p>

### Final Hiring &amp; Integrity Report
Combines resume authenticity (`45%`) and practical work-sample score (`55%`) into a weighted trust index, alongside rubric breakdown, candidate transcript, phase-tagged anti-cheat telemetry, recruiter-only webcam playback/download, and print-ready PDF export.

<p align="center">
  <img src="docs/images/final-report.png" alt="Final Evidence Brief and Integrity Report" width="95%" />
</p>

---

## Key Capabilities

- **Zero-VPN Mainland China Operation:** FastAPI connects directly to `https://api.deepseek.com` (`deepseek-flash`, JSON object mode). The Next.js frontend ships with system font stacks, local icons, and locally bundled walkthrough videos (`frontend/public/videos/`).
- **Strict Dual-Portal Security Boundary:** Candidate routes (`/api/sessions/{id}/candidate*`) strip all audit scores, claims, rubrics, answer keys, risk labels, and recording URLs server-side.
- **Role-Adaptive Assessment Formats:** `is_coding_jd()` automatically restricts non-coding roles to `job_simulation`, `multi_select`, and `structured_qa`, reserving `code_edit` for technical/software JDs.
- **Phone-as-Camera QR Fallback:** If a candidate has no physical webcam (including laptops with only virtual cameras like OBS installed), a one-click QR pairing flow connects their smartphone over WebRTC with automatic HTTP JPEG/PCM relay fallback.
- **Real-Time Proctoring & Telemetry:** Monitors tab switches, window blur (+ privacy shield), copy/cut/paste attempts, DevTools shortcuts, OS/IM screenshot shortcuts (`PrintScreen`, `Win/Cmd+Shift+S/3/4/5`, WeChat `Alt+A`, QQ `Ctrl+Alt+A`, `Ctrl+P/S`), split-screen resizing, screen-share attempts (`getDisplayMedia`), rapid text bursts (`>60 chars` in `≤500 ms`), fullscreen exits, and camera disconnects. Right-click is blocked silently without raising a false copy/paste alert.
- **Continuous Camera + Audio Recording:** Captures video (`300 kbps`) and audio (`64 kbps`) via `MediaRecorder`, uploads safely on submission (non-blocking if upload fails so answers are never lost), and serves playback exclusively to recruiters with Range-request seeking.
- **Bilingual UI (`EN` / `中文`):** Instant client-side switching across both portals, error messages, and generated work samples.

---

## Architecture

```mermaid
flowchart LR
    R["Recruiter Portal<br/>(/recruiter)"] -->|REST JSON / Multipart| API["FastAPI Backend<br/>(backend/main.py)"]
    C["Candidate Portal<br/>(/assess/:id)"] -->|Sanitized API + Telemetry| API
    P["Phone Camera Page<br/>(/phone-camera/:id)"] -->|WebRTC Signaling / Relay| API
    API -->|openai AsyncOpenAI<br/>JSON mode| DS["DeepSeek API<br/>(deepseek-flash)"]
    API -->|Atomic RLock Store| STORE["backend/data/<br/>sessions.json · recordings/ · attachments/"]
```

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.5.0` (App Router), React `18.3.1`, TypeScript `5.6.3`, Tailwind CSS `3.4.15`, `lucide-react`, `qrcode-generator` |
| **Backend** | Python `3.11+`, FastAPI `>=0.115.0`, Uvicorn `[standard]`, Pydantic `>=2.9.0`, PyMuPDF (`fitz`), `python-multipart`, `python-dotenv` |
| **AI** | DeepSeek (`deepseek-flash` via `https://api.deepseek.com`, official `openai` Python SDK) |
| **Persistence** | Thread-safe local JSON store (`backend/data/sessions.json`) + local disk media directories (designed for persistent volumes such as Railway) |
| **Deployment** | Multi-stage `Dockerfile.frontend` (`node:20-alpine`) and `Dockerfile.backend` (`python:3.11-slim`) |
| **Testing** | `pytest` + `httpx` (`28 passed, 1 skipped` live DeepSeek test by default) |

---

## Scoring & Verification Logic

### 1. Verbatim Quote Grounding
`ground_verbatim_quote()` (`backend/services/deepseek_service.py`) maps each AI-extracted claim back to the source resume:
1. Exact contiguous substring match.
2. Whitespace-flexible regex match returning the exact original slice.
3. Best-match `difflib.SequenceMatcher` line/clause match (`ratio ≥ 0.45`).

On the frontend, `EvidenceAuditTab.tsx` uses exact `indexOf` matching to highlight grounded spans inline; any unmatched quote stays clearly visible on the claim card without breaking rendering.

### 2. Combined Trust Score
```text
combined_trust_score = round(authenticity_score * 0.45 + task_score * 0.55)
```
- **Resume Authenticity (`0–100`):** Prompt-weighted audit — Engineering First-Principles (`35%`), Quantitative Metric Plausibility (`30%`), Ownership Scope Coherence (`20%`), Role Fit & Evidence Completeness (`15%`).
- **Work Sample (`task_score`, `0–100`):**
  - Empty or unmodified starter code short-circuits to `0` (`0` LLM calls).
  - `multi_select` blends **75% deterministic option accuracy** + **25% LLM rationale evaluation**.
  - `job_simulation`, `structured_qa`, and `code_edit` are rubric-graded by DeepSeek.
- **Recommendations:** `Strong Hire` (`combined ≥ 75` & `task ≥ 70`), `Proceed with Caution` (`combined ≥ 48` & `task ≥ 45`), otherwise `High Risk · Do Not Advance`.

### 3. Anti-Cheat Risk Levels
Computed independently from `combined_trust_score` in `backend/session_store.py`:
- **`high_risk`:** `≥2` tab switches, `≥15s` away, `≥1` paste, `≥1` abnormal text burst, `≥1` DevTools/screenshot/screen-share attempt, `≥2` split-screen shrinks, `≥1` camera disconnect, or `≥2` fullscreen exits.
- **`suspicious`:** `1` tab switch, `≥2` window blurs, `≥1` copy attempt, `1` split-screen shrink, or `1` fullscreen exit.
- **`clean`:** Otherwise.

---

## Quick Start

### 1. Configure Environment Variables

Copy `.env.example` to `.env` and add your DeepSeek API key:

```env
DEEPSEEK_API_KEY=sk-your-deepseek-api-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash

BACKEND_HOST=127.0.0.1
BACKEND_PORT=8000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
NEXT_TELEMETRY_DISABLED=1
```

### 2. Start the Backend (FastAPI)

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Start the Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:3000` (redirects to `/recruiter`), click **New Candidate Audit**, and press **Fill Demo Data** to test the full flow immediately with the built-in bilingual demo CV & JD (`Alex Lin` / `林子轩`).

### 4. Docker Deployment

```bash
# Backend
docker build -f Dockerfile.backend -t zhizhen-backend .
docker run -p 8000:8000 -e DEEPSEEK_API_KEY=sk-... -v zhizhen_data:/app/backend/data zhizhen-backend

# Frontend (NEXT_PUBLIC_API_BASE_URL must be passed at build time)
docker build -f Dockerfile.frontend --build-arg NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 -t zhizhen-frontend .
docker run -p 3000:3000 zhizhen-frontend
```

---

## API Overview

| Group | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Core (V1)** | `GET /api/health` | Health status & `deepseek_configured` flag |
| | `GET /api/demo-preset?lang=zh\|en` | Built-in bilingual demo CV + JD |
| | `POST /api/audit` | Upload PDF/TXT or paste text → DeepSeek audit |
| | `POST /api/evaluate-task` | Standalone work-sample evaluation |
| **Recruiter** | `GET /api/sessions` | List session summaries |
| | `POST /api/sessions` | Create and persist an audited session |
| | `GET /api/sessions/{id}/recruiter` | Full session record + recomputed integrity summary |
| | `DELETE /api/sessions` / `/{id}` | Clear all sessions or delete a single session + media |
| | `POST /api/sessions/{id}/work-samples/generate` | Generate 1–3 bilingual tasks (batch or single slot) |
| | `PUT / DELETE /api/sessions/{id}/work-samples/{slot}` | Edit, approve, or delete a work sample (`0–2`) |
| | `POST /api/sessions/{id}/publish` | Lock approved samples & generate `/assess/{id}` |
| | `GET /api/sessions/{id}/recruiter/recording` | Recruiter-only webcam video stream (Range-supported) |
| **Attachments** | `POST /api/sessions/{id}/work-samples/attachments` | Upload reference file (`≤15 MB`, max 8 per sample) |
| | `GET /api/sessions/{id}/{recruiter\|candidate}/attachments/{att_id}` | Role-scoped attachment download/view |
| **Candidate** | `GET /api/sessions/{id}/candidate` | Zero-leak lobby / active sample / locked receipt |
| | `POST /api/sessions/{id}/candidate/begin` | Enter `02:00` reading phase |
| | `POST /api/sessions/{id}/candidate/start-answering` | Unlock `05:00` answering phase |
| | `POST /api/sessions/{id}/candidate/next-sample` | Burn current slot & advance forward |
| | `POST /api/sessions/{id}/candidate/telemetry` | Record anti-cheat event (`sendBeacon` supported) |
| | `POST /api/sessions/{id}/candidate/recording` | Upload `video/webm` or `video/mp4` (`≤50 MB`) |
| | `POST /api/sessions/{id}/candidate/submit` | Score submission & lock final report (`409` on repeat) |
| **Phone Cam** | `POST /api/sessions/{id}/phone-camera/rooms` | Create token-protected 1-hour pairing room |
| | `GET / POST /api/phone-camera/{room}/{state\|signal\|frame\|audio}` | WebRTC SDP/ICE signaling + HTTP JPEG/PCM relay |

> **LLM Usage per Candidate:** Typically **3 DeepSeek API calls** end-to-end (`1` audit + `1` batch work-sample generation + `1` evaluation), or `2` calls when using manual tasks or submitting an empty answer.

---

## Testing

```bash
# Run mocked backend test suite (28 passed, 1 skipped)
pytest backend/tests/test_smoke.py -v

# Include live DeepSeek API smoke test (requires a funded DEEPSEEK_API_KEY)
RUN_LIVE_DEEPSEEK_TEST=1 pytest backend/tests/test_smoke.py -v
```

Frontend verification:
```bash
cd frontend && npm run build
```

---

## Repository Structure

```text
zhizhen/
├── backend/
│   ├── main.py                      # FastAPI routes (27 endpoints) & media/relay handlers
│   ├── config.py                    # Env config (DeepSeek, CORS, upload limits)
│   ├── schemas.py                   # Pydantic contracts & dual-portal responses
│   ├── session_store.py             # Thread-safe JSON store & integrity escalation logic
│   ├── sample_data.py               # Bilingual demo CV & JD fixture
│   ├── services/
│   │   ├── deepseek_service.py      # DeepSeek client, quote grounding, generation, grading
│   │   └── pdf_parser.py            # PyMuPDF PDF/TXT extraction & validation
│   └── tests/test_smoke.py          # 29 pytest cases (API, security boundaries, telemetry)
├── frontend/
│   ├── public/                      # Logos, favicons & local walkthrough videos
│   └── src/
│       ├── app/                     # Next.js App Router (/recruiter, /assess, /phone-camera)
│       ├── components/              # Recruiter tabs, Candidate room, Camera overlay
│       ├── hooks/                   # useProctoringMonitor.ts
│       └── lib/                     # API client, i18n messages, theme, helpers
├── docs/images/                     # README screenshots
├── Dockerfile.backend
├── Dockerfile.frontend
├── TECHNICAL_AUDIT_REPORT.md        # Detailed implementation & gap audit
└── .env.example
```

---

## Known Limitations & Roadmap

This repository is an MVP built for single-instance deployment. Current intentional limitations (documented in full in [TECHNICAL_AUDIT_REPORT.md](TECHNICAL_AUDIT_REPORT.md)):

- **No Authentication / Multi-Tenancy:** Recruiter routes do not yet enforce login, RBAC, or org isolation.
- **No Relational Database:** Uses a local JSON file (`sessions.json`) + disk media; migrating to PostgreSQL + object storage is required for multi-replica scaling.
- **No Code Execution Sandbox:** `code_edit` submissions are reviewed via DeepSeek rubric grading rather than compiled/executed against unit tests.
- **No Scanned-PDF OCR:** Image-only PDFs are rejected with HTTP `400` rather than OCR'd.
- **No Batch Matching Endpoints:** Candidates are audited individually (no `/api/match-all` bulk upload yet).
- **WebRTC STUN in Mainland China:** `stun.l.google.com` may be unreachable without a VPN; the built-in HTTP JPEG/PCM relay fallback handles those networks automatically.
- **No Token Metering Yet:** `response.usage` from DeepSeek is not currently logged or stored per session.
