"""Persistent JSON-backed local session store for ZhiZhen Dual-Portal workflows.

Backed by `backend/data/sessions.json`. Starts completely empty (`[]`) if the file
does not exist — NEVER pre-seeds fake or sample applicant sessions.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
import threading
import time
import uuid
from typing import Optional

from backend.config import PROJECT_ROOT
from backend.schemas import (
    CANDIDATE_VISIBLE_EVENT_TYPES,
    MAX_WORK_SAMPLES,
    CandidateActiveSessionResponse,
    CandidateAlert,
    CandidateCompletedSessionResponse,
    CandidateLobbySessionResponse,
    CandidateWorkSample,
    CreateSessionRequest,
    IntegrityEvent,
    IntegrityRiskLevel,
    IntegritySummary,
    PhaseEventCounts,
    SessionRecord,
    SessionSummary,
    WorkSample,
)

logger = logging.getLogger("zhizhen.session_store")

DEFAULT_SESSIONS_PATH = PROJECT_ROOT / "backend" / "data" / "sessions.json"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def utc_now_ms() -> int:
    return int(time.time() * 1000)


def compute_overall_risk_score(authenticity_score: int) -> int:
    return max(0, min(100, 100 - int(authenticity_score)))


def compute_phase_remaining_sec(
    phase_started_at: Optional[int],
    limit_sec: int,
    now_ms: Optional[int] = None,
) -> int:
    if phase_started_at is None:
        return limit_sec
    current_ms = now_ms if now_ms is not None else utc_now_ms()
    elapsed_sec = max(0, (current_ms - phase_started_at) // 1000)
    return max(0, limit_sec - int(elapsed_sec))


def _accumulate_phase_counts(events: list[IntegrityEvent]) -> PhaseEventCounts:
    tab_switches = 0
    window_blurs = 0
    away_ms = 0
    copy_attempts = 0
    paste_attempts = 0
    cut_attempts = 0
    context_menus = 0
    devtools = 0
    bursts = 0
    screenshots = 0
    split_screens = 0
    screen_shares = 0
    fullscreen_exits = 0
    camera_disconnects = 0
    switches = 0

    for ev in events:
        t = ev.event_type
        if t == "tab_hidden":
            tab_switches += 1
        elif t == "tab_returned" and ev.duration_away_ms:
            away_ms += ev.duration_away_ms
        elif t == "window_blur":
            window_blurs += 1
        elif t == "copy_attempt":
            copy_attempts += 1
        elif t == "paste_attempt":
            paste_attempts += 1
        elif t == "cut_attempt":
            cut_attempts += 1
        elif t == "context_menu":
            context_menus += 1
        elif t == "devtools_shortcut":
            devtools += 1
        elif t == "abnormal_text_burst":
            bursts += 1
        elif t == "screenshot_attempt":
            screenshots += 1
        elif t == "window_shrunk_splitscreen":
            split_screens += 1
        elif t == "screen_share_attempt":
            screen_shares += 1
        elif t == "fullscreen_exited":
            fullscreen_exits += 1
        elif t == "camera_disconnected":
            camera_disconnects += 1
        elif t == "sample_switched":
            switches += 1

    return PhaseEventCounts(
        tab_switch_count=tab_switches,
        window_blur_count=window_blurs,
        total_away_sec=round(away_ms / 1000.0, 1),
        copy_attempt_count=copy_attempts,
        paste_attempt_count=paste_attempts,
        cut_attempt_count=cut_attempts,
        context_menu_count=context_menus,
        devtools_shortcut_count=devtools,
        abnormal_text_burst_count=bursts,
        screenshot_attempt_count=screenshots,
        split_screen_count=split_screens,
        screen_share_attempt_count=screen_shares,
        fullscreen_exit_count=fullscreen_exits,
        camera_disconnect_count=camera_disconnects,
        samples_switched_count=switches,
    )


def compute_integrity_summary(events: list[IntegrityEvent]) -> IntegritySummary:
    ordered = sorted(events, key=lambda e: e.server_ts_ms)
    reading_events = [e for e in ordered if e.phase == "reading"]
    answering_events = [e for e in ordered if e.phase == "answering"]

    total_counts = _accumulate_phase_counts(ordered)
    reading_counts = _accumulate_phase_counts(reading_events)
    answering_counts = _accumulate_phase_counts(answering_events)

    risk: IntegrityRiskLevel = "clean"
    if (
        total_counts.tab_switch_count >= 2
        or total_counts.total_away_sec >= 15
        or total_counts.paste_attempt_count >= 1
        or total_counts.abnormal_text_burst_count >= 1
        or total_counts.devtools_shortcut_count >= 1
        or total_counts.screenshot_attempt_count >= 1
        or total_counts.screen_share_attempt_count >= 1
        or total_counts.split_screen_count >= 2
        or total_counts.camera_disconnect_count >= 1
        or total_counts.fullscreen_exit_count >= 2
    ):
        risk = "high_risk"
    elif (
        total_counts.tab_switch_count == 1
        or total_counts.window_blur_count >= 2
        or total_counts.copy_attempt_count >= 1
        or total_counts.split_screen_count == 1
        or total_counts.fullscreen_exit_count == 1
    ):
        risk = "suspicious"

    return IntegritySummary(
        integrity_risk=risk,
        tab_switch_count=total_counts.tab_switch_count,
        window_blur_count=total_counts.window_blur_count,
        total_away_sec=total_counts.total_away_sec,
        copy_attempt_count=total_counts.copy_attempt_count,
        paste_attempt_count=total_counts.paste_attempt_count,
        cut_attempt_count=total_counts.cut_attempt_count,
        context_menu_count=total_counts.context_menu_count,
        devtools_shortcut_count=total_counts.devtools_shortcut_count,
        abnormal_text_burst_count=total_counts.abnormal_text_burst_count,
        screenshot_attempt_count=total_counts.screenshot_attempt_count,
        split_screen_count=total_counts.split_screen_count,
        screen_share_attempt_count=total_counts.screen_share_attempt_count,
        fullscreen_exit_count=total_counts.fullscreen_exit_count,
        camera_disconnect_count=total_counts.camera_disconnect_count,
        samples_switched_count=total_counts.samples_switched_count,
        reading_phase_events=reading_counts,
        answering_phase_events=answering_counts,
        events=ordered,
    )


class SessionStore:
    """Thread-safe local JSON persistence for recruiter & candidate sessions."""

    def __init__(self, file_path: Optional[Path] = None) -> None:
        self._explicit_path = file_path
        self._lock = threading.RLock()

    @property
    def file_path(self) -> Path:
        if self._explicit_path is not None:
            return self._explicit_path
        env_override = os.getenv("ZHIZHEN_SESSIONS_PATH", "").strip()
        if env_override:
            return Path(env_override)
        return DEFAULT_SESSIONS_PATH

    @property
    def recordings_dir(self) -> Path:
        return self.file_path.parent / "recordings"

    @property
    def attachments_dir(self) -> Path:
        return self.file_path.parent / "attachments"

    def set_file_path(self, path: Optional[Path]) -> None:
        with self._lock:
            self._explicit_path = path

    def _read_all_unlocked(self) -> list[SessionRecord]:
        target = self.file_path
        if not target.exists():
            return []
        try:
            raw_text = target.read_text(encoding="utf-8").strip()
            if not raw_text:
                return []
            parsed = json.loads(raw_text)
            if not isinstance(parsed, list):
                logger.warning("sessions.json root is not a list; returning empty list")
                return []
            records: list[SessionRecord] = []
            for item in parsed:
                if isinstance(item, dict):
                    try:
                        records.append(SessionRecord.model_validate(item))
                    except Exception as exc:
                        logger.warning("Skipping corrupt session record: %s", exc)
            return records
        except Exception as exc:
            logger.warning("Failed reading session store %s: %s", target, exc)
            return []

    def _write_all_unlocked(self, records: list[SessionRecord]) -> None:
        target = self.file_path
        target.parent.mkdir(parents=True, exist_ok=True)
        serialized = json.dumps(
            [rec.model_dump(mode="json") for rec in records],
            ensure_ascii=False,
            indent=2,
        )
        tmp_path = target.with_suffix(".json.tmp")
        tmp_path.write_text(serialized, encoding="utf-8")
        os.replace(tmp_path, target)

    def list_summaries(self) -> list[SessionSummary]:
        with self._lock:
            records = self._read_all_unlocked()
            records.sort(key=lambda r: r.updated_at, reverse=True)
            return [
                SessionSummary(
                    session_id=rec.session_id,
                    candidate_name=rec.candidate_name,
                    target_role=rec.target_role,
                    status=rec.status,
                    overall_risk_score=rec.overall_risk_score,
                    authenticity_score=rec.audit_result.authenticity_score,
                    combined_trust_score=(
                        rec.evaluation_result.combined_trust_score
                        if rec.evaluation_result
                        else None
                    ),
                    recommendation=(
                        rec.evaluation_result.recommendation
                        if rec.evaluation_result
                        else None
                    ),
                    integrity_risk=(
                        rec.integrity_summary.integrity_risk
                        if rec.integrity_summary
                        else None
                    ),
                    created_at=rec.created_at,
                    updated_at=rec.updated_at,
                )
                for rec in records
            ]

    def get_session(self, session_id: str) -> Optional[SessionRecord]:
        with self._lock:
            for rec in self._read_all_unlocked():
                if rec.session_id == session_id:
                    return rec
            return None

    def create_session(self, payload: CreateSessionRequest) -> SessionRecord:
        with self._lock:
            records = self._read_all_unlocked()
            existing_ids = {r.session_id for r in records}

            requested_id = (payload.audit_result.session_id or "").strip()
            session_id = (
                requested_id
                if requested_id and requested_id not in existing_ids
                else str(uuid.uuid4())
            )

            audit_copy = payload.audit_result.model_copy(update={"session_id": session_id})
            candidate_name = (
                payload.candidate_name.strip()
                or audit_copy.candidate_name.strip()
                or ("Candidate" if payload.lang == "en" else "候选人")
            )
            target_role = (
                payload.target_role.strip()
                or audit_copy.target_role.strip()
                or ("Target Role" if payload.lang == "en" else "目标岗位")
            )
            resume_text = (
                payload.resume_text.strip()
                or audit_copy.extracted_resume_text.strip()
            )
            if resume_text and not audit_copy.extracted_resume_text:
                audit_copy = audit_copy.model_copy(update={"extracted_resume_text": resume_text})

            now = utc_now_iso()
            record = SessionRecord(
                session_id=session_id,
                candidate_name=candidate_name,
                target_role=target_role,
                job_description=payload.job_description.strip(),
                resume_text=resume_text,
                lang=payload.lang,
                status="audited",
                overall_risk_score=compute_overall_risk_score(audit_copy.authenticity_score),
                audit_result=audit_copy,
                work_samples=[],
                max_selection_trials=3,
                trials_used=0,
                active_slot_index=0,
                selected_sample_id=None,
                phase=None,
                phase_started_at=None,
                started_at=None,
                submitted_at=None,
                reading_limit_sec=120,
                time_limit_sec=300,
                candidate_answer=None,
                structured_answer=None,
                elapsed_sec=None,
                telemetry=None,
                integrity_events=[],
                integrity_summary=None,
                recording=None,
                evaluation_result=None,
                created_at=now,
                updated_at=now,
            )
            records.append(record)
            self._write_all_unlocked(records)
            return record

    def save_session(self, updated: SessionRecord) -> SessionRecord:
        with self._lock:
            records = self._read_all_unlocked()
            updated = updated.model_copy(update={"updated_at": utc_now_iso()})
            replaced = False
            for idx, rec in enumerate(records):
                if rec.session_id == updated.session_id:
                    records[idx] = updated
                    replaced = True
                    break
            if not replaced:
                records.append(updated)
            self._write_all_unlocked(records)
            return updated

    def delete_session(self, session_id: str) -> Optional[SessionRecord]:
        with self._lock:
            records = self._read_all_unlocked()
            removed: Optional[SessionRecord] = None
            remaining: list[SessionRecord] = []
            for rec in records:
                if rec.session_id == session_id and removed is None:
                    removed = rec
                else:
                    remaining.append(rec)
            if removed is None:
                return None
            self._write_all_unlocked(remaining)
            return removed

    def clear_all_sessions(self) -> list[SessionRecord]:
        with self._lock:
            records = self._read_all_unlocked()
            self._write_all_unlocked([])
            return records


def get_candidate_samples(session: SessionRecord) -> list[WorkSample]:
    """Ordered list (length N, 1 <= N <= 3) of work samples served to the candidate.

    Uses the `published_samples` snapshot locked at publish time; falls back to
    `work_samples` for legacy records persisted before flexible sample counts existed.
    """
    source = session.published_samples or session.work_samples
    return sorted(source, key=lambda s: s.slot_index)[:MAX_WORK_SAMPLES]


def get_total_samples(session: SessionRecord) -> int:
    return max(1, min(MAX_WORK_SAMPLES, len(get_candidate_samples(session)) or 1))


def compute_switches_remaining(total_samples: int, active_slot_index: int) -> int:
    return max(0, (total_samples - 1) - active_slot_index)


def build_candidate_alerts(events: list[IntegrityEvent]) -> list[CandidateAlert]:
    """Sanitized, chronological candidate-visible alert log.

    Folds each `tab_returned` duration into the preceding `tab_hidden` / `window_blur`
    alert so the job seeker sees one entry per exit (e.g. "Tab switched (away 4s)").
    Never exposes detail strings, char counts, risk levels, or recruiter scoring.
    """
    ordered = sorted(events, key=lambda e: e.server_ts_ms)
    alerts: list[CandidateAlert] = []
    pending_exit_idx: Optional[int] = None

    for ev in ordered:
        if ev.event_type == "tab_returned":
            if pending_exit_idx is not None and ev.duration_away_ms is not None:
                alerts[pending_exit_idx] = alerts[pending_exit_idx].model_copy(
                    update={"duration_away_sec": round(ev.duration_away_ms / 1000.0, 1)}
                )
            pending_exit_idx = None
            continue

        if ev.event_type not in CANDIDATE_VISIBLE_EVENT_TYPES:
            continue

        alerts.append(
            CandidateAlert(
                event_type=ev.event_type,
                phase=ev.phase,
                sample_slot=ev.sample_slot,
                timestamp_ms=ev.client_ts_ms or ev.server_ts_ms,
            )
        )
        if ev.event_type in ("tab_hidden", "window_blur"):
            pending_exit_idx = len(alerts) - 1

    return alerts


def sanitize_work_sample_for_candidate(sample: WorkSample) -> CandidateWorkSample:
    return CandidateWorkSample(
        sample_id=sample.sample_id,
        slot_index=sample.slot_index,
        task_format=sample.task_format,
        zh=sample.zh,
        en=sample.en,
        attachments=sample.attachments,
        reading_limit_sec=sample.reading_limit_sec,
        time_limit_sec=sample.time_limit_sec,
    )


def sanitize_session_for_candidate(
    session: SessionRecord,
) -> (
    CandidateLobbySessionResponse
    | CandidateActiveSessionResponse
    | CandidateCompletedSessionResponse
):
    """Server-side security boundary: strips ALL audit, claim, risk, rubric, and integrity data."""
    if session.status == "completed":
        return CandidateCompletedSessionResponse(
            session_id=session.session_id,
            status="completed",
            target_role=session.target_role,
        )

    if session.status == "published":
        return CandidateLobbySessionResponse(
            session_id=session.session_id,
            status="published",
            candidate_name=session.candidate_name,
            target_role=session.target_role,
            total_samples=get_total_samples(session),
            reading_limit_sec=session.reading_limit_sec,
            answer_limit_sec=session.time_limit_sec,
        )

    # status is "reading" or "answering" (or legacy "in_progress")
    phase = "answering" if session.status in ("answering", "in_progress") else "reading"
    sorted_samples = get_candidate_samples(session)
    total = get_total_samples(session)
    slot_idx = max(0, min(total - 1, session.active_slot_index))
    active_sample = next(
        (ws for ws in sorted_samples if ws.slot_index == slot_idx),
        sorted_samples[0],
    )
    limit_sec = (
        session.reading_limit_sec if phase == "reading" else active_sample.time_limit_sec
    )
    remaining = compute_phase_remaining_sec(session.phase_started_at, limit_sec)

    return CandidateActiveSessionResponse(
        session_id=session.session_id,
        status=phase,
        candidate_name=session.candidate_name,
        target_role=session.target_role,
        active_slot_index=active_sample.slot_index,
        total_samples=total,
        trials_used=max(1, min(total, session.trials_used)),
        switches_remaining=compute_switches_remaining(total, active_sample.slot_index),
        phase=phase,
        phase_started_at=session.phase_started_at or utc_now_ms(),
        phase_remaining_sec=remaining,
        reading_limit_sec=session.reading_limit_sec,
        answer_limit_sec=active_sample.time_limit_sec,
        work_sample=sanitize_work_sample_for_candidate(active_sample),
        candidate_alerts=build_candidate_alerts(session.integrity_events),
    )


session_store = SessionStore()
