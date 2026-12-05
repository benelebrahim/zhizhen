# 职真 (ZhiZhen) — Engineering Handoff Contract (`v1-antigravity-mvp` -> Codex Polish)

**Owner:** Youness Eddamsyry
**Competition Track:** 2026 Global OPC 3.0 Innovation & Entrepreneurship Challenge (Season 2) — 智联招聘 (Zhaopin) Bounty Track

---

## 1. Frozen API & Schema Contracts (DO NOT BREAK)
Codex must **preserve all route paths, HTTP methods, and JSON field names** defined in `backend/schemas.py` and `frontend/src/types/api.ts`:
- `GET /api/health`
- `GET /api/demo-preset`
- `POST /api/audit` (`multipart/form-data` -> `AuditResponse`)
- `POST /api/evaluate-task` (`application/json` -> `TaskEvaluationResponse`)

If backend validation or error handling is improved, maintain exact compatibility with these TypeScript interfaces.

---

## 2. Hard Constraints (DO NOT VIOLATE)
1. **Zero-VPN Mainland China Operation:**
   - Keep `DEEPSEEK_BASE_URL=https://api.deepseek.com` and `model="deepseek-flash"`.
   - Do NOT introduce Google Fonts, external JS/CSS CDNs, or services blocked inside China.
2. **Design System Integrity:**
   - Maintain Simplified Chinese (`简体中文`) UI copy across all user-facing screens.
   - Preserve the Light/Dark theme toggle and minimalist enterprise aesthetic.
   - Do NOT add neon glows, purple/blue AI gradients, or generic AI sparkle icons.

---

## 3. Codex Polish Objectives (Target Areas for Youness)
1. **Backend Resilience & DeepSeek JSON Parsing (`backend/services/deepseek_service.py`):**
   - Enforce a 60-second timeout and 1 automatic retry on transient DeepSeek API errors.
   - Add defensive JSON extraction (stripping markdown fences if returned) and Pydantic fallback defaults so malformed LLM output never causes a `500 Internal Server Error`.
   - Ensure `verbatim_quote` verification checks whether the quote exists in the source resume text (and flags approximate matches cleanly without crashing).
   - Restrict PDF upload size to `10 MB` max and handle corrupt/encrypted PDFs with a clean `400` error message in Chinese.
2. **Frontend Timer, State & Error UX (`frontend/src/components/`):**
   - Ensure the 5-minute (`300s`) countdown timer uses `Date.now()` delta calculation (preventing browser tab throttling drift) and triggers auto-submission cleanly once at `00:00` without duplicate `POST /api/evaluate-task` calls.
   - Prevent accidental page reload loss during Stage 3 by warning on `beforeunload` while the timer is active.
   - Ensure `@media print` CSS cleanly formats Stage 4 (`ReportView.tsx`) for PDF export (hiding navigation buttons and forcing light-mode high-contrast print layout).
3. **End-to-End Verification (`backend/tests/test_smoke.py`):**
   - Add a `pytest` smoke test suite verifying `/api/health`, `/api/demo-preset`, `/api/audit` (with mocked and live DeepSeek responses), and `/api/evaluate-task`.

---

## 4. Do-Not-Touch Zones
- Do not change the core scoring weights or prompt rubric criteria in `backend/services/deepseek_service.py` without running `test_smoke.py` before and after.
- Do not replace FastAPI or Next.js with a different framework.
