"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Video,
  VideoOff,
  XCircle,
} from "lucide-react";
import ZhiZhenLogo from "@/components/ZhiZhenLogo";
import { getRecruiterRecordingUrl } from "@/lib/api";
import { useLanguage, type Translator } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import type {
  ClaimStatus,
  IntegrityEvent,
  IntegrityRiskLevel,
  RecommendationType,
  SessionRecord,
  TaskFormat,
} from "@/types/api";

interface FinalHiringReportTabProps {
  session: SessionRecord;
  isRefreshing: boolean;
  onRefresh: () => Promise<void>;
  onGoToStudio: () => void;
}

const RECOMMENDATION_STYLES: Record<
  RecommendationType,
  {
    labelKey: MessageKey;
    banner: string;
    badge: string;
    icon: React.ReactNode;
  }
> = {
  strong_hire: {
    labelKey: "recStrongHire",
    banner:
      "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
    badge: "bg-emerald-700 text-white",
    icon: (
      <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
    ),
  },
  proceed_with_caution: {
    labelKey: "recCaution",
    banner:
      "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
    badge: "bg-amber-600 text-white",
    icon: (
      <AlertTriangle className="h-5 w-5 text-amber-700 dark:text-amber-400" />
    ),
  },
  reject: {
    labelKey: "recReject",
    banner:
      "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100",
    badge: "bg-red-700 text-white",
    icon: <XCircle className="h-5 w-5 text-red-700 dark:text-red-400" />,
  },
};

const INTEGRITY_RISK_META: Record<
  IntegrityRiskLevel,
  {
    labelKey: MessageKey;
    badgeCls: string;
    icon: React.ReactNode;
  }
> = {
  clean: {
    labelKey: "integrityRiskClean",
    badgeCls:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
    icon: <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
  },
  suspicious: {
    labelKey: "integrityRiskSuspicious",
    badgeCls:
      "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
    icon: <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
  },
  high_risk: {
    labelKey: "integrityRiskHigh",
    badgeCls:
      "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
    icon: <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />,
  },
};

const CLAIM_BADGE: Record<ClaimStatus, { key: MessageKey; cls: string }> = {
  high_risk: {
    key: "highRiskLabel",
    cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300",
  },
  needs_probing: {
    key: "needsProbingLabel",
    cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
  },
  verified: {
    key: "verifiedLabel",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
};

const FORMAT_KEYS: Record<TaskFormat, MessageKey> = {
  job_simulation: "formatJobSimulation",
  multi_select: "formatMultiSelect",
  structured_qa: "formatStructuredQa",
  code_edit: "formatCodeEdit",
};

function describeIntegrityEvent(ev: IntegrityEvent, t: Translator): string {
  switch (ev.event_type) {
    case "tab_hidden":
      return t("evTabHidden");
    case "tab_returned":
      return t("evTabReturned", {
        sec: ((ev.duration_away_ms || 0) / 1000).toFixed(1),
      });
    case "window_blur":
      return t("evWindowBlur");
    case "copy_attempt":
      return t("evCopyAttempt");
    case "cut_attempt":
      return t("evCutAttempt");
    case "paste_attempt":
      return t("evPasteAttempt", { chars: ev.char_count ?? 0 });
    case "context_menu":
      return t("evContextMenu");
    case "devtools_shortcut":
      return t("evDevtoolsShortcut");
    case "abnormal_text_burst":
      return t("evAbnormalBurst", { chars: ev.char_count ?? 0 });
    case "screenshot_attempt":
      return ev.detail
        ? t("evScreenshotAttemptDetail", { detail: ev.detail })
        : t("evScreenshotAttempt");
    case "window_shrunk_splitscreen":
      return t("evSplitScreen");
    case "screen_share_attempt":
      return t("evScreenShare");
    case "fullscreen_exited":
      return t("evFullscreenExited");
    case "camera_disconnected":
      return t("evCameraDisconnected");
    case "sample_switched":
      return t("evSampleSwitched");
  }
}

function formatRecordingDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatFileSize(bytes: number): string {
  const safe = Math.max(0, bytes || 0);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(safe / 1024))} KB`;
}

export default function FinalHiringReportTab({
  session,
  isRefreshing,
  onRefresh,
  onGoToStudio,
}: FinalHiringReportTabProps) {
  const { language, locale, t } = useLanguage();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showTimeline, setShowTimeline] = useState<boolean>(
    (session.integrity_summary?.events.length || 0) > 0
  );

  const selectedSample =
    session.work_samples.find(
      (ws) => ws.sample_id === session.selected_sample_id
    ) ||
    session.work_samples.find(
      (ws) => ws.slot_index === session.active_slot_index
    );

  const localizedSample = selectedSample
    ? language === "en"
      ? selectedSample.en
      : selectedSample.zh
    : null;

  const candidateRelativePath = `/assess/${session.session_id}`;
  const candidateFullUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${candidateRelativePath}`
      : candidateRelativePath;

  // 1. Not published yet
  if (
    session.status === "audited" ||
    session.status === "curating_samples"
  ) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center rounded-lg border border-[#E5E7EB] bg-white p-8 text-center dark:border-[#2A3342] dark:bg-[#161B22]">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F6F9] text-[#8C95A6] dark:bg-[#1C222D]">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-base font-semibold text-[#222222] dark:text-[#F0F4F8]">
          {t("reportLockedNotPublishedTitle")}
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
          {t("reportLockedNotPublishedDesc")}
        </p>
        <button
          type="button"
          onClick={onGoToStudio}
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white hover:bg-[#003EE0]"
        >
          <span>{t("goToStudioBtn")}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  // 2. Waiting for candidate (published, reading, or answering)
  if (
    session.status === "published" ||
    session.status === "reading" ||
    session.status === "answering" ||
    session.status === "in_progress" ||
    !session.evaluation_result
  ) {
    const handleCopyLink = async () => {
      try {
        await navigator.clipboard.writeText(candidateFullUrl);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      } catch {
        // Ignore clipboard failure
      }
    };

    const waitingHeadingKey: MessageKey =
      session.status === "reading"
        ? "reportWaitingReadingTitle"
        : session.status === "answering" || session.status === "in_progress"
        ? "reportWaitingAnsweringTitle"
        : "reportWaitingPublishedTitle";

    const liveInteg = session.integrity_summary;

    return (
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-8 dark:border-[#2A3342] dark:bg-[#161B22]">
        <div className="mx-auto max-w-xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F0F5FF] text-[#0052FF] dark:bg-[#17253B] dark:text-[#8AB8FF]">
            <Clock className="h-5 w-5 animate-pulse" />
          </div>

          <h3 className="mt-4 text-base font-semibold text-[#222222] dark:text-[#F0F4F8]">
            {t(waitingHeadingKey)}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
            {t("reportWaitingDesc")}
          </p>

          {/* Live Status & Proctoring Box */}
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 text-left text-xs sm:grid-cols-2 dark:border-[#2A3342] dark:bg-[#0D1117]">
            <div>
              <span className="text-[#8C95A6]">
                {t("candidateTrialsStatus", {
                  used: session.trials_used,
                  max:
                    session.total_samples ||
                    session.max_selection_trials ||
                    session.work_samples.length ||
                    1,
                })}
              </span>
              <p className="mt-1 font-medium text-[#222222] dark:text-[#F0F4F8]">
                {t("selectedTaskStatusLabel")}:{" "}
                {session.trials_used > 0 && selectedSample && localizedSample
                  ? `${t("slotOptionTitle", {
                      num: selectedSample.slot_index + 1,
                    })} · ${localizedSample.title}`
                  : t("notSelectedYet")}
              </p>
            </div>
            <div>
              {session.started_at && (
                <>
                  <span className="text-[#8C95A6]">{t("startedAtLabel")}</span>
                  <p className="mt-1 font-mono text-[#222222] dark:text-[#F0F4F8]">
                    {new Date(session.started_at).toLocaleString(locale)}
                  </p>
                </>
              )}
              {liveInteg && (
                <p
                  className={`mt-1.5 text-[11px] font-medium ${
                    (liveInteg.screenshot_attempt_count || 0) >= 1 ||
                    liveInteg.integrity_risk === "high_risk"
                      ? "text-red-600 dark:text-red-400"
                      : "text-[#0052FF] dark:text-[#8AB8FF]"
                  }`}
                >
                  {t("liveViolationsCountLabel", {
                    tabs: liveInteg.tab_switch_count,
                    cp:
                      liveInteg.copy_attempt_count +
                      liveInteg.paste_attempt_count +
                      liveInteg.cut_attempt_count,
                    shots: liveInteg.screenshot_attempt_count ?? 0,
                  })}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isRefreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white hover:bg-[#003EE0] disabled:opacity-60"
            >
              {isRefreshing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>
                {t(isRefreshing ? "refreshingBtn" : "refreshStatusBtn")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E5E7EB] bg-white px-3.5 text-xs font-medium text-[#222222] hover:bg-[#F4F6F9] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#F0F4F8]"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{t(copiedLink ? "linkCopiedBtn" : "copyLinkBtn")}</span>
            </button>

            <a
              href={candidateRelativePath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#BBD2FF] bg-[#F0F5FF] px-3.5 text-xs font-semibold text-[#0052FF] hover:bg-[#E1ECFF] dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]"
            >
              <span>{t("openCandidatePortalBtn")}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 3. Completed: Unlocked Printable Hiring & Integrity Report
  const evaluation = session.evaluation_result;
  const recMeta = RECOMMENDATION_STYLES[evaluation.recommendation];
  const elapsed = session.elapsed_sec ?? 0;

  const integrity = session.integrity_summary || {
    integrity_risk: "clean" as const,
    tab_switch_count: 0,
    window_blur_count: 0,
    total_away_sec: 0,
    copy_attempt_count: 0,
    paste_attempt_count: 0,
    cut_attempt_count: 0,
    context_menu_count: 0,
    devtools_shortcut_count: 0,
    abnormal_text_burst_count: 0,
    screenshot_attempt_count: 0,
    fullscreen_exit_count: 0,
    camera_disconnect_count: 0,
    samples_switched_count: 0,
    reading_phase_events: {
      tab_switch_count: 0,
      window_blur_count: 0,
      total_away_sec: 0,
      copy_attempt_count: 0,
      paste_attempt_count: 0,
      cut_attempt_count: 0,
      context_menu_count: 0,
      devtools_shortcut_count: 0,
      abnormal_text_burst_count: 0,
      screenshot_attempt_count: 0,
      fullscreen_exit_count: 0,
      camera_disconnect_count: 0,
      samples_switched_count: 0,
    },
    answering_phase_events: {
      tab_switch_count: 0,
      window_blur_count: 0,
      total_away_sec: 0,
      copy_attempt_count: 0,
      paste_attempt_count: 0,
      cut_attempt_count: 0,
      context_menu_count: 0,
      devtools_shortcut_count: 0,
      abnormal_text_burst_count: 0,
      screenshot_attempt_count: 0,
      fullscreen_exit_count: 0,
      camera_disconnect_count: 0,
      samples_switched_count: 0,
    },
    events: [],
  };

  const integRiskMeta = INTEGRITY_RISK_META[integrity.integrity_risk];
  const completedSampleNum = (selectedSample?.slot_index ?? session.active_slot_index) + 1;

  const submittedFormatted = session.submitted_at
    ? new Date(session.submitted_at).toLocaleString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const handleCopyFollowUp = async (idx: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="print-full-width space-y-5">
      {/* Top Action Strip (Hidden in Print) */}
      <div className="no-print flex items-center justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0050FD] px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#003EE0]"
        >
          <Printer className="h-4 w-4" />
          <span>{t("printReportBtn")}</span>
        </button>
      </div>

      {/* Certificate Header & Score Matrix */}
      <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7 dark:border-[#263145] dark:bg-[#131924]">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-start dark:border-[#263145]">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <ZhiZhenLogo variant="horizontal" size="sm" />
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">
                {t("reportCertBadge")}
              </span>
            </div>
            <h1 className="print-text-dark text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              <bdi>{session.candidate_name}</bdi>
            </h1>
            <p className="print-text-muted mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t("targetRoleLabel")}: <bdi>{session.target_role}</bdi>
            </p>
          </div>

          <div className="print-text-muted space-y-1 text-[13.5px] text-slate-500 sm:text-right dark:text-slate-400">
            <p className="font-mono">
              {t("reportIdLabel")}:{" "}
              {session.session_id.slice(0, 12).toUpperCase()}
            </p>
            {submittedFormatted && (
              <p>
                {t("evaluatedAtLabel")}: {submittedFormatted}
              </p>
            )}
            <p>
              {t("timeUsedLabel", {
                min: Math.floor(elapsed / 60),
                sec: elapsed % 60,
              })}{" "}
              ·{" "}
              {t("trialsUsedReportLabel", {
                used: Math.max(1, session.trials_used),
                max:
                  session.total_samples ||
                  session.max_selection_trials ||
                  session.work_samples.length ||
                  1,
              })}
            </p>
          </div>
        </div>

        {/* Hiring Recommendation Banner */}
        <div
          className={`mt-5 flex items-start gap-3.5 rounded-xl border p-5 ${recMeta.banner}`}
        >
          <div className="mt-0.5 shrink-0">{recMeta.icon}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[13px] font-medium opacity-85">
                {t("finalRecommendationLabel")}
              </span>
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${recMeta.badge}`}
              >
                {t(recMeta.labelKey)}
              </span>
            </div>
            <p
              dir="auto"
              className="print-text-dark mt-2 text-[15px] leading-relaxed"
            >
              {evaluation.hiring_manager_verdict}
            </p>
          </div>
        </div>

        {/* 3-Column Score Matrix */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="print-surface-subtle rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#263145] dark:bg-[#0B0F17]">
            <p className="print-text-muted text-[13.5px] font-medium text-slate-600 dark:text-slate-400">
              {t("scoreResumeWeight")}
            </p>
            <p className="print-text-dark mt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
              {session.audit_result.authenticity_score}
              <span className="ml-1.5 text-sm font-normal text-slate-400">
                {t("outOf100")}
              </span>
            </p>
          </div>

          <div className="print-surface-subtle rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#263145] dark:bg-[#0B0F17]">
            <p className="print-text-muted text-[13.5px] font-medium text-slate-600 dark:text-slate-400">
              {t("scoreTaskWeight")}
            </p>
            <p className="print-text-dark mt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
              {evaluation.task_score}
              <span className="ml-1.5 text-sm font-normal text-slate-400">
                {t("outOf100")}
              </span>
            </p>
          </div>

          <div className="print-surface-subtle rounded-xl border border-[#BBD2FF] bg-[#EFF4FF]/80 p-4 dark:border-[#2B436E] dark:bg-[#16243D]">
            <p className="text-[13.5px] font-semibold text-[#0050FD] dark:text-[#60A5FA]">
              {t("scoreCombinedTrust")}
            </p>
            <p className="mt-2 text-[28px] font-bold leading-none tabular-nums text-[#0050FD] dark:text-[#60A5FA]">
              {evaluation.combined_trust_score}
              <span className="ml-1.5 text-sm font-normal opacity-80">
                {t("outOf100")}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* Dedicated Assessment Integrity & Anti-Cheat Audit Panel              */}
      {/* ==================================================================== */}
      <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-[#2A3342] dark:bg-[#161B22]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3.5 dark:border-[#2A3342]">
          <div className="flex items-center gap-2">
            {integRiskMeta.icon}
            <h2 className="print-text-dark text-sm font-semibold text-[#222222] dark:text-[#F0F4F8]">
              {t("integritySectionTitle")}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold ${integRiskMeta.badgeCls}`}
          >
            {t(integRiskMeta.labelKey)}
          </span>
        </div>

        {/* 7-Card Integrity KPI Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="print-surface-subtle rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 dark:border-[#2A3342] dark:bg-[#0D1117]">
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiTabSwitchesLabel")}
            </span>
            <p className="print-text-dark mt-1 font-mono text-sm font-bold text-[#222222] dark:text-[#F0F4F8]">
              {t("kpiTabSwitchesVal", {
                tabs: integrity.tab_switch_count,
                sec: integrity.total_away_sec,
              })}
            </p>
          </div>

          <div
            className={`print-surface-subtle rounded-[6px] border p-3.5 ${
              (integrity.screenshot_attempt_count ?? 0) >= 1
                ? "border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/35"
                : "border-[#E5E7EB] bg-[#F8F9FB] dark:border-[#2A3342] dark:bg-[#0D1117]"
            }`}
          >
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiScreenshotsLabel")}
            </span>
            <p
              className={`mt-1 font-mono text-sm font-bold ${
                (integrity.screenshot_attempt_count ?? 0) >= 1
                  ? "text-red-700 dark:text-red-300"
                  : "print-text-dark text-[#222222] dark:text-[#F0F4F8]"
              }`}
            >
              {t("kpiScreenshotsVal", {
                shots: integrity.screenshot_attempt_count ?? 0,
                rShots:
                  integrity.reading_phase_events.screenshot_attempt_count ?? 0,
                aShots:
                  integrity.answering_phase_events.screenshot_attempt_count ??
                  0,
              })}
            </p>
          </div>

          <div className="print-surface-subtle rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 dark:border-[#2A3342] dark:bg-[#0D1117]">
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiCopyPasteLabel")}
            </span>
            <p className="print-text-dark mt-1 font-mono text-sm font-bold text-[#222222] dark:text-[#F0F4F8]">
              {t("kpiCopyPasteVal", {
                copy:
                  integrity.copy_attempt_count + integrity.cut_attempt_count,
                paste: integrity.paste_attempt_count,
              })}
            </p>
          </div>

          <div className="print-surface-subtle rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 dark:border-[#2A3342] dark:bg-[#0D1117]">
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiFocusAnomaliesLabel")}
            </span>
            <p className="print-text-dark mt-1 font-mono text-sm font-bold text-[#222222] dark:text-[#F0F4F8]">
              {t("kpiFocusAnomaliesVal", {
                blur: integrity.window_blur_count,
                dev: integrity.devtools_shortcut_count,
                burst: integrity.abnormal_text_burst_count,
              })}
            </p>
          </div>

          <div className="print-surface-subtle rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 dark:border-[#2A3342] dark:bg-[#0D1117]">
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiSamplesUsedLabel")}
            </span>
            <p className="print-text-dark mt-1 font-mono text-sm font-bold text-[#222222] dark:text-[#F0F4F8]">
              {t("kpiSamplesUsedVal", {
                used: Math.max(1, session.trials_used),
                total:
                  session.total_samples ||
                  session.max_selection_trials ||
                  session.work_samples.length ||
                  1,
                final: completedSampleNum,
              })}
            </p>
          </div>

          <div
            className={`print-surface-subtle rounded-[6px] border p-3.5 ${
              (integrity.fullscreen_exit_count ?? 0) >= 2
                ? "border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/35"
                : (integrity.fullscreen_exit_count ?? 0) === 1
                ? "border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/35"
                : "border-[#E5E7EB] bg-[#F8F9FB] dark:border-[#2A3342] dark:bg-[#0D1117]"
            }`}
          >
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiFullscreenExitsLabel")}
            </span>
            <p
              className={`mt-1 font-mono text-sm font-bold ${
                (integrity.fullscreen_exit_count ?? 0) >= 2
                  ? "text-red-700 dark:text-red-300"
                  : (integrity.fullscreen_exit_count ?? 0) === 1
                  ? "text-amber-800 dark:text-amber-300"
                  : "print-text-dark text-[#222222] dark:text-[#F0F4F8]"
              }`}
            >
              {t("kpiFullscreenExitsVal", {
                count: integrity.fullscreen_exit_count ?? 0,
              })}
            </p>
          </div>

          <div
            className={`print-surface-subtle rounded-[6px] border p-3.5 ${
              (integrity.camera_disconnect_count ?? 0) >= 1
                ? "border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/35"
                : "border-[#E5E7EB] bg-[#F8F9FB] dark:border-[#2A3342] dark:bg-[#0D1117]"
            }`}
          >
            <span className="print-text-muted text-[11px] text-[#666666] dark:text-[#9BA6B8]">
              {t("kpiCameraDisconnectsLabel")}
            </span>
            <p
              className={`mt-1 font-mono text-sm font-bold ${
                (integrity.camera_disconnect_count ?? 0) >= 1
                  ? "text-red-700 dark:text-red-300"
                  : "print-text-dark text-[#222222] dark:text-[#F0F4F8]"
              }`}
            >
              {t("kpiCameraDisconnectsVal", {
                count: integrity.camera_disconnect_count ?? 0,
              })}
            </p>
          </div>
        </div>

        {/* Reading vs Answering Phase Split */}
        <p className="print-text-muted mt-3 text-xs text-[#666666] dark:text-[#9BA6B8]">
          {t("phaseSplitSummary", {
            rTabs: integrity.reading_phase_events.tab_switch_count,
            rCp:
              integrity.reading_phase_events.copy_attempt_count +
              integrity.reading_phase_events.paste_attempt_count +
              integrity.reading_phase_events.cut_attempt_count,
            rShots:
              integrity.reading_phase_events.screenshot_attempt_count ?? 0,
            aTabs: integrity.answering_phase_events.tab_switch_count,
            aCp:
              integrity.answering_phase_events.copy_attempt_count +
              integrity.answering_phase_events.paste_attempt_count +
              integrity.answering_phase_events.cut_attempt_count,
            aShots:
              integrity.answering_phase_events.screenshot_attempt_count ?? 0,
          })}
        </p>

        {/* Expandable Chronological Event Log */}
        <div className="mt-3.5 border-t border-[#E5E7EB] pt-3 dark:border-[#2A3342]">
          {integrity.events.length === 0 ? (
            <p className="print-text-muted text-xs text-[#8C95A6]">
              {t("timelineEmptyNote")}
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setShowTimeline((prev) => !prev)}
                className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052FF] hover:underline dark:text-[#8AB8FF]"
              >
                {showTimeline ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>
                  {t(
                    showTimeline ? "toggleTimelineHide" : "toggleTimelineShow",
                    { count: integrity.events.length }
                  )}
                </span>
              </button>

              {showTimeline && (
                <ul className="mt-2.5 max-h-60 divide-y divide-[#E5E7EB] overflow-y-auto rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] text-xs dark:divide-[#2A3342] dark:border-[#2A3342] dark:bg-[#0D1117]">
                  {integrity.events.map((ev) => {
                    const isReadPhase = ev.phase === "reading";
                    const timeStr = new Date(
                      ev.server_ts_ms
                    ).toLocaleTimeString(locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    });
                    return (
                      <li
                        key={ev.event_id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              isReadPhase
                                ? "bg-[#F0F5FF] text-[#0052FF] dark:bg-[#17253B] dark:text-[#8AB8FF]"
                                : "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {t(
                              isReadPhase
                                ? "phaseTagReading"
                                : "phaseTagAnswering"
                            )}
                          </span>
                          <span className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#666666] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#9BA6B8]">
                            {t("sampleTagShort", {
                              num: ev.sample_slot + 1,
                            })}
                          </span>
                          <span
                            className={`font-medium ${
                              ev.event_type === "screenshot_attempt" ||
                              ev.event_type === "screen_share_attempt" ||
                              ev.event_type === "window_shrunk_splitscreen" ||
                              ev.event_type === "fullscreen_exited" ||
                              ev.event_type === "camera_disconnected"
                                ? "text-red-700 dark:text-red-300"
                                : "print-text-dark text-[#222222] dark:text-[#E2E8F0]"
                            }`}
                          >
                            {describeIntegrityEvent(ev, t)}
                          </span>
                        </div>

                        <span className="font-mono text-[11px] text-[#8C95A6]">
                          {timeStr}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        {/* Candidate Camera Recording Card (Screen Player + Clean Print Summary) */}
        <div
          data-testid="recruiter-camera-recording-card"
          className="mt-4 border-t border-[#E5E7EB] pt-4 dark:border-[#2A3342]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-[#0052FF] dark:text-[#7EB0FF]" />
              <h3 className="print-text-dark text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                {t("recRecordingCardTitle")}
              </h3>
            </div>

            {session.recording?.available && (
              <div className="no-print flex flex-wrap items-center gap-2.5 text-xs text-[#666666] dark:text-[#9BA6B8]">
                <span className="font-mono">
                  {t("recRecordingDurationLabel")}:{" "}
                  {formatRecordingDuration(session.recording.duration_sec)}
                </span>
                <span className="text-[#CBD5E1] dark:text-[#334155]">·</span>
                <span className="font-mono">
                  {t("recRecordingSizeLabel")}:{" "}
                  {formatFileSize(session.recording.size_bytes)}
                </span>
                <a
                  href={getRecruiterRecordingUrl(session.session_id)}
                  download={session.recording.filename || `${session.session_id}.webm`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-[5px] border border-[#BBD2FF] bg-[#F0F5FF] px-2.5 text-[11px] font-semibold text-[#0052FF] transition-colors hover:bg-[#E1ECFF] dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t("recRecordingDownloadBtn")}</span>
                </a>
              </div>
            )}
          </div>

          {session.recording?.available ? (
            <>
              <div className="no-print mt-3 overflow-hidden rounded-lg border border-[#E5E7EB] bg-slate-950 dark:border-[#2A3342]">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={getRecruiterRecordingUrl(session.session_id)}
                  data-testid="recruiter-recording-video"
                  className="max-h-[340px] w-full bg-black object-contain"
                />
              </div>

              <p className="print-only print-text-muted mt-2 text-xs text-[#555555]">
                {t("recRecordingPrintLine", {
                  duration: formatRecordingDuration(session.recording.duration_sec),
                })}
              </p>
            </>
          ) : (
            <div className="print-surface-subtle mt-2.5 flex items-center gap-2 rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2.5 text-xs text-[#8C95A6] dark:border-[#2A3342] dark:bg-[#0D1117]">
              <VideoOff className="h-3.5 w-3.5 shrink-0" />
              <span>{t("recRecordingEmpty")}</span>
            </div>
          )}
        </div>
      </section>

      {/* Candidate Completed Work Sample & Submitted Answer */}
      <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#0050FD] dark:text-[#60A5FA]" />
            <h2 className="print-text-dark text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("candidateSubmissionSectionTitle")}
            </h2>
          </div>
          {selectedSample && localizedSample && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {t(FORMAT_KEYS[selectedSample.task_format || "structured_qa"])}
              </span>
              <span className="rounded-md bg-[#EFF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0050FD] dark:bg-[#16243D] dark:text-[#60A5FA]">
                {t("chosenOptionBadge", {
                  num: selectedSample.slot_index + 1,
                })}{" "}
                · {localizedSample.title}
              </span>
            </div>
          )}
        </div>

        {localizedSample && (
          <p
            dir="auto"
            className="print-text-muted mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
          >
            {localizedSample.scenario}
          </p>
        )}

        <div className="mt-3.5">
          <span className="text-xs font-semibold text-slate-400">
            {t("candidateRawAnswerLabel")}
          </span>
          <pre
            dir="auto"
            className="print-surface-subtle mt-1.5 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[13.5px] leading-relaxed text-slate-800 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-200"
          >
            {session.candidate_answer?.trim() || t("emptyAnswerPlaceholder")}
          </pre>
        </div>
      </section>

      {/* Rubric Breakdown */}
      <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
        <div className="mb-4 flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#0050FD] dark:text-[#60A5FA]" />
          <h2 className="print-text-dark text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("rubricBreakdownTitle")}
          </h2>
        </div>

        <div className="space-y-3.5">
          {evaluation.rubric_breakdown.map((item, idx) => (
            <div
              key={idx}
              className="print-surface-subtle rounded-lg border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#263145] dark:bg-[#0B0F17]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="print-text-dark text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <bdi>{item.criterion}</bdi>
                </span>
                <span className="font-mono text-sm font-bold text-[#0050FD] dark:text-[#60A5FA]">
                  {item.score} / 100
                </span>
              </div>
              <div className="my-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${
                    item.score >= 75
                      ? "bg-emerald-600"
                      : item.score >= 50
                      ? "bg-amber-500"
                      : "bg-red-600"
                  }`}
                  style={{ width: `${item.score}%` }}
                />
              </div>
              <p
                dir="auto"
                className="print-text-muted text-sm leading-relaxed text-slate-600 dark:text-slate-300"
              >
                {item.comment}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Strengths & Gaps */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="mb-3.5 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="print-text-dark text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("verifiedStrengthsTitle")}
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-200">
            {evaluation.strengths.map((s, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span dir="auto" className="print-text-dark leading-relaxed">
                  {s}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="mb-3.5 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
            <h2 className="print-text-dark text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("gapsAndRisksTitle")}
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-200">
            {evaluation.gaps_and_red_flags.map((g, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                <span dir="auto" className="print-text-dark leading-relaxed">
                  {g}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Follow-Up Interview Questions */}
      <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
        <div className="mb-3.5 flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#0050FD] dark:text-[#60A5FA]" />
          <h2 className="print-text-dark text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("finalFollowUpTitle")}
          </h2>
        </div>
        <div className="space-y-2.5">
          {evaluation.follow_up_questions.map((q, idx) => (
            <div
              key={idx}
              className="print-surface-subtle flex items-start justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 px-4 py-3 dark:border-[#263145] dark:bg-[#0B0F17]"
            >
              <p
                dir="auto"
                className="print-text-dark text-sm leading-relaxed text-slate-800 dark:text-slate-200"
              >
                <span className="mr-2 font-mono font-semibold text-[#0050FD] dark:text-[#60A5FA]">
                  Q{idx + 1}
                </span>
                {q}
              </p>
              <button
                type="button"
                onClick={() => void handleCopyFollowUp(idx, q)}
                className="no-print inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:text-slate-900 dark:border-[#263145] dark:bg-[#131924] dark:text-slate-300"
              >
                {copiedIdx === idx ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{t("copiedBtn")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t("copyBtn")}</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Resume Claim Archive Table */}
      <section className="print-card rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
        <h2 className="print-text-dark mb-3.5 text-base font-semibold text-slate-900 dark:text-slate-100">
          {t("claimsAppendixTitle")}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#263145] dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">{t("colRiskLevel")}</th>
                <th className="py-2.5 pr-4 font-medium">
                  {t("colClaimSummary")}
                </th>
                <th className="py-2.5 font-medium">{t("colEngineeringBasis")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#263145]">
              {session.audit_result.claims.map((claim) => {
                const badge = CLAIM_BADGE[claim.status];
                return (
                  <tr key={claim.id} className="align-top">
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span
                        className={`inline-block rounded-md border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {t(badge.key)}
                      </span>
                    </td>
                    <td className="print-text-dark py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      <bdi>{claim.claim_summary}</bdi>
                    </td>
                    <td className="print-text-muted py-3 leading-relaxed text-slate-600 dark:text-slate-300">
                      <bdi>{claim.reasoning}</bdi>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
