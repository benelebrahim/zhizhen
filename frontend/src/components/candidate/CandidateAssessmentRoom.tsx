"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Loader2,
  Lock,
  Moon,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sun,
  X,
} from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import { useProctoringMonitor } from "@/hooks/useProctoringMonitor";
import { localizeError, useLanguage, type Translator } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import { useTheme } from "@/lib/theme";
import {
  beginCandidateAssessment,
  fetchCandidateSession,
  nextCandidateSample,
  startCandidateAnswering,
  submitCandidateAssessment,
} from "@/lib/api";
import type {
  CandidateActiveSessionResponse,
  CandidateAlert,
  CandidateSessionResponse,
  TaskFormat,
  TelemetryEventType,
} from "@/types/api";

interface CandidateAssessmentRoomProps {
  sessionId: string;
}

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const FORMAT_BADGE_KEY: Record<TaskFormat, MessageKey> = {
  job_simulation: "formatJobSimulation",
  multi_select: "formatMultiSelect",
  structured_qa: "formatStructuredQa",
  code_edit: "formatCodeEdit",
};

function isHighSeverityCandidateEvent(evType: TelemetryEventType): boolean {
  return (
    evType === "screenshot_attempt" ||
    evType === "screen_share_attempt" ||
    evType === "paste_attempt" ||
    evType === "abnormal_text_burst" ||
    evType === "devtools_shortcut" ||
    evType === "window_shrunk_splitscreen"
  );
}

function formatCandidateBannerText(
  alert: CandidateAlert,
  t: Translator
): string {
  const phaseLabel = t(
    alert.phase === "reading"
      ? "alertPhaseReadingShort"
      : "alertPhaseAnsweringShort"
  );
  switch (alert.event_type) {
    case "tab_hidden":
    case "tab_returned":
    case "window_blur":
      return t("alertBannerTabSwitch", { phase: phaseLabel });
    case "screenshot_attempt":
      return t("alertBannerScreenshot", { phase: phaseLabel });
    case "copy_attempt":
    case "cut_attempt":
    case "paste_attempt":
    case "context_menu":
      return t("alertBannerCopyPaste", { phase: phaseLabel });
    case "window_shrunk_splitscreen":
      return t("alertBannerSplitScreen", { phase: phaseLabel });
    case "screen_share_attempt":
      return t("alertBannerScreenShare", { phase: phaseLabel });
    case "devtools_shortcut":
      return t("alertBannerDevtools", { phase: phaseLabel });
    case "abnormal_text_burst":
      return t("alertBannerBurst", { phase: phaseLabel });
    default:
      return t("warnShortcutDetected");
  }
}

function formatCandidateAlertEntry(
  alert: CandidateAlert,
  t: Translator
): string {
  const away =
    alert.duration_away_sec != null && alert.duration_away_sec > 0
      ? alert.duration_away_sec.toFixed(1).replace(/\.0$/, "")
      : null;

  switch (alert.event_type) {
    case "tab_hidden":
      return away
        ? t("candEvTabSwitchedAway", { sec: away })
        : t("candEvTabSwitched");
    case "window_blur":
      return away
        ? t("candEvWindowBlurAway", { sec: away })
        : t("candEvWindowBlur");
    case "screenshot_attempt":
      return t("candEvScreenshot");
    case "copy_attempt":
      return t("candEvCopyBlocked");
    case "cut_attempt":
      return t("candEvCutBlocked");
    case "paste_attempt":
      return t("candEvPasteBlocked");
    case "context_menu":
      return t("candEvContextMenu");
    case "window_shrunk_splitscreen":
      return t("candEvSplitScreen");
    case "screen_share_attempt":
      return t("candEvScreenShare");
    case "devtools_shortcut":
      return t("candEvDevtools");
    case "abnormal_text_burst":
      return t("candEvTextBurst");
    default:
      return t("warnShortcutDetected");
  }
}

function PrintBlockedAssessmentNotice() {
  return (
    <div
      className="candidate-print-disabled-notice hidden"
      aria-hidden="true"
      data-testid="candidate-print-blocker"
    >
      <div className="max-w-lg rounded-lg border-2 border-[#111827] bg-white px-8 py-10 text-center">
        <p className="text-lg font-bold text-[#111827]">
          测评期间已禁用页面打印功能
        </p>
        <p className="mt-1.5 text-base font-semibold text-[#111827]">
          Printing disabled during assessment
        </p>
        <p className="mt-4 text-xs leading-relaxed text-[#4B5563]">
          智联招聘 · 岗位实战微测评内容受保护，请返回浏览器窗口继续作答。
          <br />
          Assessment content is protected. Please return to your browser window to continue.
        </p>
      </div>
    </div>
  );
}

function TaskPromptWatermark({
  candidateName,
  sessionId,
}: {
  candidateName: string;
  sessionId: string;
}) {
  const reactId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const patternId = `zp-wm-${reactId}`;
  const label = `${candidateName} · ${sessionId}`;

  return (
    <div
      aria-hidden="true"
      data-testid="assessment-watermark"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden"
    >
      <svg className="pointer-events-none h-full w-full text-[#1F2937]/[0.022] dark:text-[#F3F4F6]/[0.022]">
        <defs>
          <pattern
            id={patternId}
            width="640"
            height="360"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-24)"
          >
            <text
              x="16"
              y="66"
              fill="currentColor"
              fontSize="12"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'PingFang SC', 'Microsoft YaHei', sans-serif"
              fontWeight="600"
            >
              {label}
            </text>
            <text
              x="340"
              y="300"
              fill="currentColor"
              fontSize="12"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'PingFang SC', 'Microsoft YaHei', sans-serif"
              fontWeight="600"
            >
              {label}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

export default function CandidateAssessmentRoom({
  sessionId,
}: CandidateAssessmentRoomProps) {
  const { language, locale, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  const [session, setSession] = useState<CandidateSessionResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [phaseBannerKey, setPhaseBannerKey] = useState<MessageKey | null>(null);
  const [showAlertDrawer, setShowAlertDrawer] = useState(false);
  const alertDrawerRef = useRef<HTMLDivElement | null>(null);

  // Sequential lifecycle transition states
  const [isBeginning, setIsBeginning] = useState(false);
  const [isStartingAnswer, setIsStartingAnswer] = useState(false);
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false);
  const [isSwitchingSample, setIsSwitchingSample] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  // Adaptive format answer states
  const [codeAnswer, setCodeAnswer] = useState("");
  const [simAnswer, setSimAnswer] = useState("");
  const [qaAnswers, setQaAnswers] = useState<Record<string, string>>({});
  const [multiSelections, setMultiSelections] = useState<
    Record<string, string[]>
  >({});
  const [multiRationales, setMultiRationales] = useState<
    Record<string, string>
  >({});

  // Two-phase drift-free countdown state
  const [remainingSeconds, setRemainingSeconds] = useState(120);

  const activeSession: CandidateActiveSessionResponse | null =
    session && (session.status === "reading" || session.status === "answering")
      ? session
      : null;

  const proctoring = useProctoringMonitor({
    sessionId,
    enabled: Boolean(activeSession),
    phase: activeSession?.phase || "reading",
    sampleSlot: activeSession?.active_slot_index || 0,
    initialAlerts: activeSession?.candidate_alerts,
  });

  // Close candidate alert popover on outside click
  useEffect(() => {
    if (!showAlertDrawer) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        alertDrawerRef.current &&
        !alertDrawerRef.current.contains(e.target as Node)
      ) {
        setShowAlertDrawer(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showAlertDrawer]);

  // Drift-free Date.now() timer refs & single-flight locks
  const deadlineMsRef = useRef<number | null>(null);
  const answeringStartMsRef = useRef<number>(Date.now());
  const transitioningToAnswerRef = useRef<boolean>(false);
  const hasSubmittedRef = useRef<boolean>(false);

  // Latest answer refs for single-flight auto-submit at 00:00
  const codeAnswerRef = useRef(codeAnswer);
  const simAnswerRef = useRef(simAnswer);
  const qaAnswersRef = useRef(qaAnswers);
  const multiSelectionsRef = useRef(multiSelections);
  const multiRationalesRef = useRef(multiRationales);
  const languageRef = useRef(language);

  useEffect(() => {
    codeAnswerRef.current = codeAnswer;
  }, [codeAnswer]);
  useEffect(() => {
    simAnswerRef.current = simAnswer;
  }, [simAnswer]);
  useEffect(() => {
    qaAnswersRef.current = qaAnswers;
  }, [qaAnswers]);
  useEffect(() => {
    multiSelectionsRef.current = multiSelections;
  }, [multiSelections]);
  useEffect(() => {
    multiRationalesRef.current = multiRationales;
  }, [multiRationales]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Initial load of sanitized candidate session
  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    setLoadError(null);
    fetchCandidateSession(sessionId)
      .then((data) => {
        if (!mounted) return;
        setSession(data);
      })
      .catch((err) => {
        if (!mounted) return;
        setLoadError(err instanceof Error ? err.message : t("errNetwork"));
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [sessionId, t]);

  // Sync starter code & clear draft state when sample changes or language toggles
  const activeSampleId = activeSession?.work_sample.sample_id || null;
  const prevSampleIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeSession) return;
    const sample = activeSession.work_sample;
    const zhStarter = sample.zh.starter_code || "";
    const enStarter = sample.en.starter_code || "";
    const targetStarter = language === "en" ? enStarter : zhStarter;

    if (prevSampleIdRef.current !== sample.sample_id) {
      prevSampleIdRef.current = sample.sample_id;
      setCodeAnswer(targetStarter);
      setSimAnswer("");
      setQaAnswers({});
      setMultiSelections({});
      setMultiRationales({});
      proctoring.resetInputBaseline();
      proctoring.resetInputBaseline("code_editor", targetStarter);
      return;
    }

    // Same sample, language toggled: switch starter_code only if untouched
    if (sample.task_format === "code_edit") {
      setCodeAnswer((prev) => {
        const trimmed = prev.trim();
        if (
          trimmed === "" ||
          trimmed === zhStarter.trim() ||
          trimmed === enStarter.trim()
        ) {
          proctoring.resetInputBaseline("code_editor", targetStarter);
          return targetStarter;
        }
        return prev;
      });
    }
  }, [activeSampleId, activeSession, language, proctoring]);

  // Sync Date.now() deadline from server phase_remaining_sec whenever phase or sample updates
  useEffect(() => {
    if (!activeSession) {
      deadlineMsRef.current = null;
      return;
    }

    const now = Date.now();
    deadlineMsRef.current = now + activeSession.phase_remaining_sec * 1000;
    setRemainingSeconds(activeSession.phase_remaining_sec);

    if (activeSession.phase === "answering") {
      transitioningToAnswerRef.current = false;
      const limitSec = activeSession.answer_limit_sec || 300;
      const alreadySpent = Math.max(
        0,
        limitSec - activeSession.phase_remaining_sec
      );
      answeringStartMsRef.current = now - alreadySpent * 1000;
    }
  }, [
    activeSession?.status,
    activeSession?.phase,
    activeSession?.active_slot_index,
    activeSession?.phase_started_at,
    activeSession?.phase_remaining_sec,
    activeSession?.answer_limit_sec,
  ]);

  const handleStartAnsweringPhase = useCallback(
    async (triggeredByReadingExpiry = false) => {
      if (
        !activeSession ||
        activeSession.phase !== "reading" ||
        transitioningToAnswerRef.current
      ) {
        return;
      }
      transitioningToAnswerRef.current = true;
      setActionError(null);
      setIsStartingAnswer(true);

      try {
        const updated = await startCandidateAnswering(sessionId);
        setSession(updated);
        if (triggeredByReadingExpiry) {
          setPhaseBannerKey("autoTransitionNotice");
          window.setTimeout(() => setPhaseBannerKey(null), 5000);
        }
      } catch (err) {
        transitioningToAnswerRef.current = false;
        setActionError(err instanceof Error ? err.message : t("errNetwork"));
      } finally {
        setIsStartingAnswer(false);
      }
    },
    [activeSession, sessionId, t]
  );

  const executeFinalSubmit = useCallback(
    async (triggeredByTimer: boolean) => {
      if (!activeSession || hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      setActionError(null);
      setIsSubmitting(true);
      if (triggeredByTimer) {
        setAutoSubmitted(true);
      }

      const fmt = activeSession.work_sample.task_format;
      const limitSec = activeSession.answer_limit_sec || 300;
      const elapsedSec = Math.min(
        limitSec,
        Math.max(1, Math.round((Date.now() - answeringStartMsRef.current) / 1000))
      );

      let structuredPayload: Record<string, unknown> | undefined;
      let rawAnswer = "";

      if (fmt === "multi_select") {
        structuredPayload = {
          selections: multiSelectionsRef.current,
          rationales: multiRationalesRef.current,
        };
      } else if (fmt === "structured_qa") {
        structuredPayload = {
          answers: qaAnswersRef.current,
        };
      } else if (fmt === "job_simulation") {
        rawAnswer = simAnswerRef.current;
        structuredPayload = { response: rawAnswer };
      } else {
        rawAnswer = codeAnswerRef.current;
        structuredPayload = { code: rawAnswer };
      }

      try {
        await submitCandidateAssessment(sessionId, {
          task_format: fmt,
          candidate_answer: rawAnswer,
          structured_answer: structuredPayload,
          elapsed_sec: elapsedSec,
          lang: languageRef.current,
          telemetry: {
            tab_switch_count: proctoring.localTabSwitchCount,
            paste_count: proctoring.localPasteAttemptCount,
            pasted_char_total: 0,
          },
        });
        setSession({
          session_id: sessionId,
          status: "completed",
          target_role: activeSession.target_role,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : t("errNetwork");
        if (
          msg.includes("409") ||
          msg.includes("已提交") ||
          msg.toLowerCase().includes("already been submitted")
        ) {
          setSession({
            session_id: sessionId,
            status: "completed",
            target_role: activeSession.target_role,
          });
          return;
        }
        hasSubmittedRef.current = false;
        setAutoSubmitted(false);
        setActionError(msg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      activeSession,
      proctoring.localPasteAttemptCount,
      proctoring.localTabSwitchCount,
      sessionId,
      t,
    ]
  );

  // Drift-free Date.now() tick across BOTH reading (120s) and answering (300s) phases
  useEffect(() => {
    if (!activeSession) return;

    const tick = () => {
      if (deadlineMsRef.current === null || hasSubmittedRef.current) return;
      const msLeft = deadlineMsRef.current - Date.now();
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));
      setRemainingSeconds(secsLeft);

      if (msLeft <= 0) {
        if (
          activeSession.phase === "reading" &&
          !transitioningToAnswerRef.current
        ) {
          void handleStartAnsweringPhase(true);
        } else if (
          activeSession.phase === "answering" &&
          !hasSubmittedRef.current
        ) {
          void executeFinalSubmit(true);
        }
      }
    };

    tick();
    const timerId = window.setInterval(tick, 200);
    return () => window.clearInterval(timerId);
  }, [
    activeSession,
    activeSession?.phase,
    executeFinalSubmit,
    handleStartAnsweringPhase,
  ]);

  // Reload protection throughout BOTH reading and answering phases
  useEffect(() => {
    if (!activeSession) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasSubmittedRef.current) {
        e.preventDefault();
        e.returnValue = t("candidateLeaveWarning");
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [activeSession, t]);

  const handleBeginFromLobby = async () => {
    setActionError(null);
    setIsBeginning(true);
    try {
      const started = await beginCandidateAssessment(sessionId);
      setSession(started);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("errNetwork"));
    } finally {
      setIsBeginning(false);
    }
  };

  const handleConfirmNextSample = async () => {
    if (!activeSession) return;
    setActionError(null);
    setIsSwitchingSample(true);
    try {
      transitioningToAnswerRef.current = false;
      const next = await nextCandidateSample(sessionId);
      setSession(next);
      setShowSwitchConfirm(false);
      setPhaseBannerKey(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("errNetwork"));
      setShowSwitchConfirm(false);
    } finally {
      setIsSwitchingSample(false);
    }
  };

  const handleToggleOption = (
    questionId: string,
    optionId: string,
    mode: "single" | "multiple"
  ) => {
    if (!activeSession || activeSession.phase !== "answering") return;
    setMultiSelections((prev) => {
      const current = prev[questionId] || [];
      if (mode === "single") {
        return { ...prev, [questionId]: [optionId] };
      }
      const exists = current.includes(optionId);
      const next = exists
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [questionId]: next };
    });
  };

  const handleCodeKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next =
        codeAnswer.substring(0, start) + "  " + codeAnswer.substring(end);
      setCodeAnswer(next);
      proctoring.resetInputBaseline("code_editor", next);
      window.requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  const promptContent = useMemo(() => {
    if (!activeSession) return null;
    return language === "en"
      ? activeSession.work_sample.en
      : activeSession.work_sample.zh;
  }, [activeSession, language]);

  // ==========================================================================
  // Loading & Error States
  // ==========================================================================
  if (isLoading) {
    return (
      <div className="zp-candidate candidate-assessment-shell">
        <PrintBlockedAssessmentNotice />
        <div className="candidate-screen-content flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0F141A]">
          <PortalHeader portal="candidate" />
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-[#6B7280] dark:text-[#9AA5B1]">
            <Loader2 className="h-6 w-6 animate-spin text-[#426EFF]" />
            <span>{t("candidateLoading")}</span>
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="zp-candidate candidate-assessment-shell">
        <PrintBlockedAssessmentNotice />
        <div className="candidate-screen-content flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0F141A]">
          <PortalHeader portal="candidate" />
          <div className="zp-candidate-receipt-main p-4">
            <div className="w-full max-w-md rounded-lg border border-[#E5E7EB] bg-white p-6 text-center dark:border-[#2A333E] dark:bg-[#1A2027]">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
              <h1 className="mt-3 text-base font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                {t("candidateNotAvailableTitle")}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                {localizeError(loadError || "", t)}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // Locked Receipt (status === "completed")
  // ==========================================================================
  if (session.status === "completed") {
    return (
      <div className="zp-candidate candidate-assessment-shell">
        <PrintBlockedAssessmentNotice />
        <div className="candidate-screen-content flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0F141A]">
          <PortalHeader
            portal="candidate"
            candidateRoleTitle={session.target_role}
          />
          <main className="zp-candidate-receipt-main p-4">
            <div className="zp-candidate-receipt w-full rounded-lg border border-[#E5E7EB] bg-white p-6 dark:border-[#2A333E] dark:bg-[#1A2027]">
              <div className="zp-receipt-check text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>

              {session.target_role && (
                <p className="mt-3 text-xs font-medium text-[#426EFF] dark:text-[#426EFF]">
                  {t("roleHeaderPrefix")}
                  <bdi>{session.target_role}</bdi>
                </p>
              )}

              <h1 className="mt-1.5 text-lg font-bold text-[#1F2937] dark:text-[#F3F4F6]">
                {t("receiptTitle")}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                {t("receiptBody")}
              </p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // Pre-Start Lobby (status === "published" — ZERO task content exposed)
  // ==========================================================================
  if (session.status === "published") {
    const lobbyTotalSamples = Math.max(
      1,
      Math.min(3, session.total_samples || 3)
    );
    const lobbySwitches = Math.max(0, lobbyTotalSamples - 1);
    return (
      <div className="zp-candidate candidate-assessment-shell">
        <PrintBlockedAssessmentNotice />
        <div className="candidate-screen-content flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0F141A]">
          <PortalHeader
            portal="candidate"
            candidateRoleTitle={session.target_role}
          />

        <main className="zp-candidate-lobby mx-auto flex w-full max-w-3xl flex-col px-4 py-6">
          <section className="rounded-lg border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#2A333E] dark:bg-[#1A2027]">
            <div className="border-b border-[#E5E7EB] pb-5 dark:border-[#2A333E]">
              <span className="inline-flex items-center gap-1.5 rounded border border-[#CCD8FF] bg-[#EFF3FF] px-2.5 py-0.5 text-xs font-semibold text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]">
                <Clock className="h-3.5 w-3.5" />
                <span>{t("lobbyBadge")}</span>
              </span>

              <h1 className="mt-3 text-xl font-bold text-[#1F2937] dark:text-[#F3F4F6]">
                {t("lobbyTitle")}
              </h1>
              <p className="mt-1 text-xs font-medium text-[#426EFF] dark:text-[#426EFF]">
                {t("roleHeaderPrefix")}
                <bdi>{session.target_role}</bdi>
              </p>
              <p className="mt-2.5 text-sm text-[#6B7280] dark:text-[#9AA5B1]">
                {t("lobbyGreeting", { name: session.candidate_name })}
              </p>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localizeError(actionError, t)}</span>
              </div>
            )}

            {/* 4 Scannable Rules Grid */}
            <div className="zp-candidate-rules mt-5">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A333E] dark:bg-[#0F141A]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                  <Layers className="h-4 w-4 shrink-0 text-[#426EFF] dark:text-[#426EFF]" />
                  <span>
                    1.{" "}
                    {lobbyTotalSamples === 1
                      ? t("lobbyRule1SingleTitle")
                      : t("lobbyRule1Title", {
                          total: lobbyTotalSamples,
                          switches: lobbySwitches,
                        })}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {lobbyTotalSamples === 1
                    ? t("lobbyRule1SingleDesc")
                    : t("lobbyRule1Desc", {
                        total: lobbyTotalSamples,
                        switches: lobbySwitches,
                      })}
                </p>
              </div>

              <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A333E] dark:bg-[#0F141A]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                  <Clock className="h-4 w-4 shrink-0 text-[#426EFF] dark:text-[#426EFF]" />
                  <span>2. {t("lobbyRule2Title")}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("lobbyRule2Desc")}
                </p>
              </div>

              <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A333E] dark:bg-[#0F141A]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                  <Play className="h-4 w-4 shrink-0 text-[#426EFF] dark:text-[#426EFF]" />
                  <span>3. {t("lobbyRule3Title")}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("lobbyRule3Desc")}
                </p>
              </div>

              <div className="rounded-lg border border-[#CCD8FF] bg-[#EFF3FF]/70 p-4 dark:border-[#2A333E] dark:bg-[#1A2027]/60">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">

                  <span>4. {t("lobbyRule4Title")}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("lobbyRule4Desc")}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-[#E5E7EB] pt-5 dark:border-[#2A333E]">
              <button
                type="button"
                onClick={() => void handleBeginFromLobby()}
                disabled={isBeginning}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-[#426EFF] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#3158D9] disabled:opacity-60 sm:w-auto"
              >
                {isBeginning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                <span>
                  {t(
                    isBeginning
                      ? "beginningAssessmentBtn"
                      : "beginAssessmentBtn"
                  )}
                </span>
              </button>
            </div>
          </section>
        </main>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // Active Assessment (status === "reading" | "answering")
  // ==========================================================================
  if (!activeSession || !promptContent) return null;

  const isReading = activeSession.phase === "reading";
  const currentSampleNum = activeSession.active_slot_index + 1;
  const totalSamples = Math.max(
    1,
    Math.min(3, activeSession.total_samples || 3)
  );
  const taskFormat = activeSession.work_sample.task_format;
  const alertCount = proctoring.alerts.length;
  const latestBannerAlert = proctoring.latestAlert;
  const bannerIsSevere = latestBannerAlert
    ? isHighSeverityCandidateEvent(latestBannerAlert.event_type)
    : proctoring.activeWarningKey === "warnScreenshotAttempt" ||
      proctoring.activeWarningKey === "warnPasteBlocked";
  const totalPhaseLimit = isReading
    ? activeSession.reading_limit_sec || 120
    : activeSession.answer_limit_sec || 300;
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingSeconds / totalPhaseLimit) * 100)
  );

  // Urgency styling per Section 6.2:
  // Amber under 00:30 (reading) or 01:00 (answering); Red under 00:30 (answering)
  const isRedUrgency = !isReading && remainingSeconds <= 30;
  const isAmberUrgency = isReading
    ? remainingSeconds <= 30
    : remainingSeconds <= 60 && remainingSeconds > 30;

  const timerBoxClass = isRedUrgency
    ? "border-red-400 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-950/70 dark:text-red-200"
    : isAmberUrgency
    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200"
    : isReading
    ? "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]"
    : "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]";

  const progressBarClass = isRedUrgency
    ? "bg-red-600"
    : isAmberUrgency
    ? "bg-amber-500"
    : "bg-[#426EFF]";

  const questions = promptContent.questions || [];
  const isShielded = proctoring.isPrivacyShieldActive;
  const shieldedWorkspaceStyle: React.CSSProperties | undefined = isShielded
    ? {
        filter: "blur(18px)",
        opacity: 0.08,
        pointerEvents: "none",
        userSelect: "none",
      }
    : undefined;

  return (
    <div className="zp-candidate candidate-assessment-shell">
      <PrintBlockedAssessmentNotice />
      <div className="candidate-screen-content flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0F141A]">
        {/* 64px Sticky Active Assessment Header with Prominent Center Timer */}
      <PortalHeader portal="candidate"/>
      <header className="zp-active-assessment-header sticky top-0 z-30 w-full border-b border-[#E5E7EB] bg-white dark:border-[#2A333E] dark:bg-[#1A2027]">
        <div className="zp-active-toolbar flex w-full items-center justify-between gap-2 px-3 sm:px-5">
          {/* Left: Brand Emblem + Role + Sample Indicator + Format Badge */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div
              className="hidden"
              aria-hidden="true"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3 3.5H13L5.2 12.5H13"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

            </div>

            <span className="hidden max-w-[190px]  text-xs font-semibold text-[#1F2937] xl:inline-block dark:text-[#F3F4F6]">
              <bdi>{activeSession.target_role}</bdi>
            </span>

            <span className="shrink-0 rounded border border-[#CCD8FF] bg-[#EFF3FF] px-2 py-0.5 text-xs font-semibold text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]">
              {t("sampleProgressPill", {
                current: currentSampleNum,
                total: totalSamples,
              })}
            </span>

            {totalSamples > 1 && (
              <span className="hidden shrink-0 rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs font-medium text-[#6B7280] xl:inline-block dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]">
                {t("switchesLeftPill", {
                  left: activeSession.switches_remaining,
                })}
              </span>
            )}

            <span className="hidden shrink-0 rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs font-medium text-[#6B7280] md:inline-block dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]">
              {t(FORMAT_BADGE_KEY[taskFormat])}
            </span>
          </div>

          {/* Center: High-Visibility Two-Phase Timer Block */}
          <div
            className={`zp-phase-timer flex shrink-0 items-center gap-2.5 rounded-[6px] border px-3.5 py-1.5 transition-colors ${timerBoxClass}`}
            role="timer"
            aria-live="off"
          >
            <span className="text-xs font-bold ">
              {t(isReading ? "phaseBadgeReading" : "phaseBadgeAnswering")}
            </span>
            <span className="font-mono text-xl font-bold leading-none tabular-nums sm:text-2xl">
              {formatCountdown(remainingSeconds)}
            </span>
          </div>

          {/* Right: Live Integrity Counter Pill + Phase Action Buttons + Bilingual Switcher + Theme Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Live Integrity Status Counter Pill & Event Drawer */}
            <div ref={alertDrawerRef} className="relative">
              <button
                type="button"
                onClick={() => setShowAlertDrawer((prev) => !prev)}
                aria-expanded={showAlertDrawer}
                data-testid="candidate-integrity-pill"
                className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-semibold transition-colors ${
                  alertCount === 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : alertCount >= 2 || bannerIsSevere
                    ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                }`}
              >
                {alertCount === 0 ? (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden md:inline">
                  {alertCount === 0
                    ? t("monitorCleanPill")
                    : t("monitorAlertPill", { count: alertCount })}
                </span>
                <span className="md:hidden font-mono">{alertCount}</span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-75" />
              </button>

              {showAlertDrawer && (
                <div
                  role="dialog"
                  aria-label={t("alertDrawerTitle")}
                  data-testid="candidate-alert-drawer"
                  className="absolute right-0 top-10 z-50 w-80 max-w-[90vw] rounded-lg border border-[#E5E7EB] bg-white shadow-xl dark:border-[#2A333E] dark:bg-[#1A2027]"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3.5 py-2.5 dark:border-[#2A333E]">
                    <span className="text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                      {t("alertDrawerTitle")} ({alertCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAlertDrawer(false)}
                      aria-label={t("closeBtn")}
                      className="rounded p-0.5 text-[#9CA3AF] hover:bg-[#F4F6F9] dark:hover:bg-[#1A2027]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {alertCount === 0 ? (
                    <div className="px-3.5 py-4 text-center text-xs text-[#6B7280] dark:text-[#9AA5B1]">
                      {t("alertDrawerEmpty")}
                    </div>
                  ) : (
                    <ul className="max-h-64 divide-y divide-[#E5E7EB] overflow-y-auto text-xs dark:divide-[#2A333E]">
                      {[...proctoring.alerts].reverse().map((al, idx) => {
                        const isReadEv = al.phase === "reading";
                        const timeLabel = new Date(
                          al.timestamp_ms
                        ).toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        });
                        return (
                          <li
                            key={`${al.timestamp_ms}-${idx}`}
                            className="space-y-1 px-3.5 py-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${
                                  isReadEv
                                    ? "bg-[#EFF3FF] text-[#426EFF] dark:bg-[#1A2027] dark:text-[#426EFF]"
                                    : "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                                }`}
                              >
                                {t(
                                  isReadEv
                                    ? "alertPhaseReadingShort"
                                    : "alertPhaseAnsweringShort"
                                )}
                              </span>
                              <span className="font-mono text-xs text-[#9CA3AF]">
                                {timeLabel}
                              </span>
                            </div>
                            <p
                              className={`font-medium ${
                                isHighSeverityCandidateEvent(al.event_type)
                                  ? "text-red-700 dark:text-red-300"
                                  : "text-[#1F2937] dark:text-[#F3F4F6]"
                              }`}
                            >
                              {formatCandidateAlertEntry(al, t)}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="border-t border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2 text-xs text-[#9CA3AF] dark:border-[#2A333E] dark:bg-[#0F141A]">
                    {t("alertDrawerFooter")}
                  </div>
                </div>
              )}
            </div>

            {totalSamples > 1 && activeSession.switches_remaining > 0 && (
              <button
                type="button"
                disabled={isStartingAnswer || isSubmitting || isSwitchingSample}
                onClick={() => setShowSwitchConfirm(true)}
                className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F4F6F9] hover:text-[#1F2937] disabled:opacity-50 dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1] dark:hover:text-[#F3F4F6]"
              >
                <SkipForward className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {t(
                    isReading
                      ? "nextSampleReadingBtn"
                      : "skipSampleAnsweringBtn",
                    { left: activeSession.switches_remaining }
                  )}
                </span>
              </button>
            )}

            {isReading ? (
              <button
                type="button"
                disabled={isStartingAnswer || isSwitchingSample}
                onClick={() => void handleStartAnsweringPhase(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[6px] bg-[#426EFF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#3158D9] disabled:opacity-60"
              >
                {isStartingAnswer ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>
                  {t(isStartingAnswer ? "starting5MinBtn" : "start5MinBtn")}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting || isSwitchingSample}
                onClick={() => void executeFinalSubmit(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[6px] bg-[#426EFF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#3158D9] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>
                  {t(
                    isSubmitting
                      ? "submittingAssessmentBtn"
                      : "submitAssessmentBtn"
                  )}
                </span>
              </button>
            )}

            {/* Strict Bilingual Toggle (中文 / EN) */}
            <div
              role="group"
              aria-label={t("langSwitchAria")}
              className="inline-flex h-8 items-center rounded-[6px] border border-[#E5E7EB] bg-[#F4F6F9] p-0.5 text-xs  dark:border-[#2A333E] dark:bg-[#0F141A]"
            >
              <button
                type="button"
                aria-pressed={language === "zh"}
                onClick={() => setLanguage("zh")}
                className={`h-full rounded-[4px] px-2 font-medium ${
                  language === "zh"
                    ? "bg-[#426EFF] text-white"
                    : "text-[#6B7280] dark:text-[#9AA5B1]"
                }`}
              >
                中文
              </button>
              <button
                type="button"
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
                className={`h-full rounded-[4px] px-2 font-medium ${
                  language === "en"
                    ? "bg-[#426EFF] text-white"
                    : "text-[#6B7280] dark:text-[#9AA5B1]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t(theme === "light" ? "switchDark" : "switchLight")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E5E7EB] bg-white text-[#6B7280] hover:bg-[#F4F6F9] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Full-Width Header Bottom Countdown Progress Bar */}
        <div className="h-[3px] w-full bg-[#E5E7EB] dark:bg-[#2A333E]">
          <div
            className={`h-full transition-colors duration-200 ${progressBarClass}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* High-Contrast Persistent Live Proctoring Alert Banner (Pinned Below Sticky Header) */}
      {(latestBannerAlert || proctoring.activeWarningKey) && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="candidate-live-alert-banner"
          className={`zp-inline-integrity-alert flex items-center justify-between gap-3 border-b px-4 py-2 text-xs ${
            bannerIsSevere
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              : "border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950/90 dark:text-amber-100"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {bannerIsSevere ? (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            )}
            <span className="leading-snug">
              {latestBannerAlert
                ? formatCandidateBannerText(latestBannerAlert, t)
                : proctoring.activeWarningKey
                ? t(proctoring.activeWarningKey)
                : ""}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {alertCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAlertDrawer(true)}
                className={`rounded px-2 py-0.5 text-xs font-bold underline-offset-2 hover:underline ${
                  bannerIsSevere
                    ? "bg-transparent text-red-700 dark:text-red-300"
                    : "bg-amber-200/80 text-amber-950 dark:bg-amber-900 dark:text-amber-100"
                }`}
              >
                {t("monitorAlertPill", { count: alertCount })}
              </button>
            )}
            <button
              type="button"
              onClick={proctoring.dismissWarning}
              aria-label={t("dismissWarningAria")}
              className={`rounded p-0.5 ${
                bannerIsSevere
                  ? "hover:bg-white/20"
                  : "hover:bg-amber-200/70 dark:hover:bg-amber-900"
              }`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Auto-Transition / Auto-Submit / Error Notices */}
      {phaseBannerKey && (
        <div className="border-b border-[#CCD8FF] bg-[#EFF3FF] px-4 py-2 text-center text-xs font-medium text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]">
          {t(phaseBannerKey)}
        </div>
      )}

      {autoSubmitted && isSubmitting && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          {t("autoSubmittingBanner")}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-2 text-center text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          {localizeError(actionError, t)}
        </div>
      )}

      {/* ==================================================================== */}
      {/* Instant Privacy Curtain (window.blur & document.visibilitychange)    */}
      {/* ==================================================================== */}
      {isShielded && (
        /* unslop-anything-ignore clickable-div -- existing privacy alertdialog has keyboard dismissal; proctoring handlers stay unchanged. */
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label={t("privacyShieldTitle")}
          data-testid="privacy-curtain-overlay"
          onMouseDown={proctoring.dismissPrivacyShieldIfFocused}
          onClick={proctoring.dismissPrivacyShieldIfFocused}
          style={{
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
          }}
          tabIndex={0}
          onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();proctoring.dismissPrivacyShieldIfFocused();}}}
          className="fixed inset-x-0 bottom-0 top-16 z-40 flex select-none items-center justify-center bg-[#F4F6F9]/92 p-6 dark:bg-[#0F141A]/94"
        >
          <div className="w-full max-w-lg rounded-lg border border-[#CCD8FF] bg-white p-6 text-center shadow-xl dark:border-[#2A333E] dark:bg-[#1A2027]">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF3FF] text-[#426EFF] dark:bg-[#1A2027] dark:text-[#426EFF]">
              <EyeOff className="h-5 w-5" />
            </div>
            <p className="mt-3 text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
              {t("privacyShieldBadge")}
            </p>
            <h2 className="mt-1.5 text-base font-bold text-[#1F2937] dark:text-[#F3F4F6]">
              {t("privacyShieldTitle")}
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
              {t("privacyShieldDesc")}
            </p>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* Format 3: Targeted Code Edit (Split Workspace)                       */}
      {/* ==================================================================== */}
      {taskFormat === "code_edit" ? (
        <main
          style={shieldedWorkspaceStyle}
          aria-hidden={isShielded}
          className="grid flex-1 grid-cols-1 lg:h-[calc(100vh-64px)] lg:grid-cols-12 lg:overflow-hidden"
        >
          {/* Protected Left Prompt Pane (user-select: none + Traceable Faint Watermark) */}
          <aside
            onContextMenu={proctoring.handleProtectedContextMenu}
            className="select-none overflow-y-auto border-b border-[#E5E7EB] bg-white lg:col-span-5 lg:h-full lg:border-b-0 lg:border-r dark:border-[#2A333E] dark:bg-[#1A2027]"
          >
            <div className="relative min-h-full p-5 lg:p-6">
              <TaskPromptWatermark
                candidateName={activeSession.candidate_name}
                sessionId={activeSession.session_id}
              />
            {isReading && (
              <div className="mb-4 rounded-lg border border-[#CCD8FF] bg-[#EFF3FF] p-3.5 dark:border-[#2A333E] dark:bg-[#1A2027]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#426EFF] dark:text-[#426EFF]">
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>{t("readingModeBannerTitle")}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("readingModeBannerDesc")}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#EFF3FF] px-2 py-0.5 text-xs font-semibold text-[#426EFF] dark:bg-[#1A2027] dark:text-[#426EFF]">
                {t(FORMAT_BADGE_KEY[taskFormat])}
              </span>
              {(promptContent.topic_tag || promptContent.summary) && (
                <span className="rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs text-[#6B7280] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]">
                  <bdi>{promptContent.topic_tag || promptContent.summary}</bdi>
                </span>
              )}
            </div>

            <h1
              dir="auto"
              className="mt-3 text-lg font-bold leading-snug text-[#1F2937] dark:text-[#F3F4F6]"
            >
              {promptContent.title}
            </h1>

            <section className="mt-4 border-t border-[#E5E7EB] pt-4 dark:border-[#2A333E]">
              <h2 className="text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
                {t("candidateScenarioSection")}
              </h2>
              <p
                dir="auto"
                className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#1F2937] dark:text-[#F3F4F6]"
              >
                {promptContent.scenario}
              </p>
            </section>

            {promptContent.instructions.length > 0 && (
              <section className="mt-4 border-t border-[#E5E7EB] pt-4 dark:border-[#2A333E]">
                <h2 className="text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
                  {t("candidateInstructionsSection")}
                </h2>
                <ol className="mt-2.5 space-y-2">
                  {promptContent.instructions.map((ins, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3 text-sm text-[#1F2937] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#426EFF] font-mono text-xs font-semibold text-white">
                        {idx + 1}
                      </span>
                      <span dir="auto" className="leading-relaxed">
                        {ins}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            </div>
          </aside>

          {/* Right Targeted Code Editor */}
          <section className="flex min-h-[420px] flex-col bg-white lg:col-span-7 lg:h-full dark:bg-[#0F141A]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2.5 dark:border-[#2A333E] dark:bg-[#1A2027]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                <Code2 className="h-4 w-4 text-[#426EFF] dark:text-[#426EFF]" />
                <span>{t("codeWorkspaceTitle")}</span>
                {isReading && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Lock className="h-3 w-3" />
                    <span>{t("codeLockedNotice")}</span>
                  </span>
                )}
              </div>

              {!isReading && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    const starter = promptContent.starter_code || "";
                    proctoring.resetInputBaseline("code_editor", starter);
                    setCodeAnswer(starter);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#6B7280] hover:bg-[#F4F6F9] hover:text-[#1F2937] disabled:opacity-50 dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{t("resetStarterBtn")}</span>
                </button>
              )}
            </div>

            <textarea
              aria-label={t("codeWorkspaceTitle")}
              value={codeAnswer}
              readOnly={isReading}
              disabled={isSubmitting}
              onContextMenu={
                isReading ? proctoring.handleProtectedContextMenu : undefined
              }
              onChange={(e) => {
                if (isReading) return;
                const val = e.target.value;
                proctoring.trackInputChange("code_editor", val);
                setCodeAnswer(val);
              }}
              onKeyDown={isReading ? undefined : handleCodeKeyDown}
              spellCheck={false}
              placeholder={t("candidateEditorPlaceholder")}
              className={`w-full flex-1 resize-none border-0 p-5 font-mono text-[13.5px] leading-6 focus:outline-none ${
                isReading
                  ? "select-none bg-[#F8F9FB] text-[#6B7280] dark:bg-[#121720] dark:text-[#9AA5B1]"
                  : "bg-white text-[#1F2937] dark:bg-[#0F141A] dark:text-[#F3F4F6]"
              }`}
            />

            <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2 text-xs text-[#9CA3AF] dark:border-[#2A333E] dark:bg-[#1A2027]">
              <span className="font-mono">
                {t("editorLineCharStats", {
                  lines: codeAnswer.split("\n").length,
                  chars: codeAnswer.length,
                })}
              </span>
              <span>{t("editorTabHint")}</span>
            </div>
          </section>
        </main>
      ) : (
        /* ================================================================== */
        /* Format 1 & 2: Multi-Select & Structured Short Q&A (Scannable Flow) */
        /* ================================================================== */
        <main
          style={shieldedWorkspaceStyle}
          aria-hidden={isShielded}
          className="relative mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-6 lg:px-6"
        >
          <TaskPromptWatermark
            candidateName={activeSession.candidate_name}
            sessionId={activeSession.session_id}
          />
          {/* Calm Read-Only Mode Banner during 2-Min Reading */}
          {isReading && (
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#CCD8FF] bg-[#EFF3FF] p-4 sm:flex-row sm:items-center dark:border-[#2A333E] dark:bg-[#1A2027]">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#426EFF] dark:text-[#426EFF]">
                  <Eye className="h-4 w-4 shrink-0" />
                  <span>{t("readingModeBannerTitle")}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("readingModeBannerDesc")}
                </p>
              </div>
              <button
                type="button"
                disabled={isStartingAnswer}
                onClick={() => void handleStartAnsweringPhase(false)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#426EFF] px-4 text-xs font-semibold text-white hover:bg-[#3158D9] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{t("start5MinBtn")}</span>
              </button>
            </div>
          )}

          {/* Compact Scenario Header Card (Protected: user-select: none) */}
          <section
            onContextMenu={proctoring.handleProtectedContextMenu}
            className="select-none rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#2A333E] dark:bg-[#1A2027]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#EFF3FF] px-2 py-0.5 text-xs font-semibold text-[#426EFF] dark:bg-[#1A2027] dark:text-[#426EFF]">
                {t(FORMAT_BADGE_KEY[taskFormat])}
              </span>
              {(promptContent.topic_tag || promptContent.summary) && (
                <span className="rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs text-[#6B7280] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]">
                  <bdi>{promptContent.topic_tag || promptContent.summary}</bdi>
                </span>
              )}
            </div>

            <h1
              dir="auto"
              className="mt-2.5 text-lg font-bold text-[#1F2937] dark:text-[#F3F4F6]"
            >
              {promptContent.title}
            </h1>

            <div className="mt-3 rounded-[6px] border-l-[3px] border-[#426EFF] bg-[#F8F9FB] px-4 py-3 dark:bg-[#0F141A]">
              <span className="text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
                {t("candidateScenarioSection")}
              </span>
              <p
                dir="auto"
                className="mt-1 text-sm leading-relaxed text-[#1F2937] dark:text-[#F3F4F6]"
              >
                {promptContent.scenario}
              </p>
            </div>
          </section>

          {/* Format 0: Real-World Day-1 Job Simulation */}
          {taskFormat === "job_simulation" && (
            <div className="space-y-4">
              {promptContent.artifact_context?.trim() && (
                <section
                  onContextMenu={proctoring.handleProtectedContextMenu}
                  className="select-none rounded-lg border border-[#CCD8FF] bg-[#F8FAFF] p-5 dark:border-[#2A333E] dark:bg-[#121C2E]"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span>{t("candidateArtifactSection")}</span>
                  </div>
                  <pre
                    dir="auto"
                    className="mt-2.5 whitespace-pre-wrap break-words rounded-[6px] border border-[#CCD8FF] bg-white p-4 font-sans text-sm leading-relaxed text-[#1F2937] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6]"
                  >
                    {promptContent.artifact_context}
                  </pre>
                </section>
              )}

              {promptContent.instructions.length > 0 && (
                <section
                  onContextMenu={proctoring.handleProtectedContextMenu}
                  className="select-none rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-[#2A333E] dark:bg-[#1A2027]"
                >
                  <h2 className="text-xs font-semibold  text-[#426EFF] dark:text-[#426EFF]">
                    {t("candidateInstructionsSection")}
                  </h2>
                  <ol className="mt-2.5 space-y-2">
                    {promptContent.instructions.map((ins, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-3 text-sm text-[#1F2937] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6]"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#426EFF] font-mono text-xs font-semibold text-white">
                          {idx + 1}
                        </span>
                        <span dir="auto" className="leading-relaxed">
                          {ins}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-[#2A333E] dark:bg-[#1A2027]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="job-simulation-response"
                    className="select-none text-sm font-semibold text-[#1F2937] dark:text-[#F3F4F6]"
                  >
                    {t("candidateSimulationResponseLabel")}
                  </label>
                  {isReading && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <Lock className="h-3 w-3" />
                      <span>{t("candidateSimulationLockedNotice")}</span>
                    </span>
                  )}
                </div>

                <textarea
                  id="job-simulation-response"
                  rows={8}
                  value={simAnswer}
                  readOnly={isReading}
                  disabled={isReading || isSubmitting}
                  placeholder={
                    isReading
                      ? t("qaLockedPlaceholder")
                      : promptContent.response_placeholder ||
                        t("candidateSimulationPlaceholder")
                  }
                  onChange={(e) => {
                    if (isReading) return;
                    const val = e.target.value;
                    proctoring.trackInputChange("sim_response", val);
                    setSimAnswer(val);
                  }}
                  className="mt-3 w-full rounded-[6px] border border-[#E5E7EB] bg-white p-3.5 text-sm leading-relaxed text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#426EFF] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F8F9FB] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6] dark:disabled:bg-[#121720]"
                />
              </section>
            </div>
          )}

          {/* Format 1: Multi-Select Question Cards */}
          {taskFormat === "multi_select" && (
            <div className="space-y-4">
              {questions.map((q, qIdx) => {
                const mode =
                  q.selection_mode === "multiple" ? "multiple" : "single";
                const picked = multiSelections[q.id] || [];
                return (
                  <section
                    key={q.id}
                    onContextMenu={proctoring.handleProtectedContextMenu}
                    className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-[#2A333E] dark:bg-[#1A2027]"
                  >
                    <div className="select-none flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#426EFF] font-mono text-xs font-semibold text-white">
                          {qIdx + 1}
                        </span>
                        <h2
                          dir="auto"
                          className="text-sm font-semibold leading-relaxed text-[#1F2937] dark:text-[#F3F4F6]"
                        >
                          {q.prompt}
                        </h2>
                      </div>
                      <span className="shrink-0 rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs font-medium text-[#6B7280] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]">
                        {t(
                          mode === "multiple"
                            ? "modeMultipleChoice"
                            : "modeSingleChoice"
                        )}
                      </span>
                    </div>

                    <div className="mt-3.5 grid grid-cols-1 gap-2.5">
                      {(q.options || []).map((opt) => {
                        const isChecked = picked.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isReading || isSubmitting}
                            onClick={() =>
                              handleToggleOption(q.id, opt.id, mode)
                            }
                            className={`select-none flex w-full items-center gap-3 rounded-[7px] border px-3.5 py-3 text-left text-sm transition-colors ${
                              isChecked
                                ? "border-[#426EFF] bg-[#EFF3FF] text-[#1F2937] dark:border-[#426EFF] dark:bg-[#1A2027] dark:text-[#F3F4F6]"
                                : isReading
                                ? "cursor-not-allowed border-[#E5E7EB] bg-[#F8F9FB] text-[#6B7280] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#9AA5B1]"
                                : "border-[#E5E7EB] bg-white text-[#1F2937] hover:border-[#CCD8FF] hover:bg-[#F8FAFF] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6]"
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold ${
                                isChecked
                                  ? "bg-[#426EFF] text-white"
                                  : "border border-[#D1D5DB] bg-[#F8F9FB] text-[#6B7280] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]"
                              }`}
                            >
                              {isChecked ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                opt.id
                              )}
                            </span>
                            <span dir="auto" className="leading-snug">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {q.include_rationale && (
                      <div className="mt-3.5 border-t border-[#E5E7EB] pt-3 dark:border-[#2A333E]">
                        <label className="select-none mb-1 block text-xs font-medium text-[#6B7280] dark:text-[#9AA5B1]">
                          {t("optionalRationaleLabel")}
                        </label>
                        <input
                          type="text"
                          value={multiRationales[q.id] || ""}
                          readOnly={isReading}
                          disabled={isReading || isSubmitting}
                          placeholder={t(
                            isReading
                              ? "qaLockedPlaceholder"
                              : "optionalRationalePlaceholder"
                          )}
                          onChange={(e) => {
                            const val = e.target.value;
                            proctoring.trackInputChange(`rat_${q.id}`, val);
                            setMultiRationales((prev) => ({
                              ...prev,
                              [q.id]: val,
                            }));
                          }}
                          className="h-10 w-full rounded-[6px] border border-[#E5E7EB] bg-white px-3 text-xs text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#426EFF] focus:outline-none disabled:bg-[#F8F9FB] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6] dark:disabled:bg-[#121720]"
                        />
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* Format 2: Structured Short Q&A Cards */}
          {taskFormat === "structured_qa" && (
            <div className="space-y-4">
              {questions.map((q, qIdx) => (
                <section
                  key={q.id}
                  onContextMenu={proctoring.handleProtectedContextMenu}
                  className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-[#2A333E] dark:bg-[#1A2027]"
                >
                  <div className="select-none flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#426EFF] font-mono text-xs font-semibold text-white">
                      {qIdx + 1}
                    </span>
                    <label
                      htmlFor={`qa-input-${q.id}`}
                      dir="auto"
                      className="text-sm font-semibold leading-relaxed text-[#1F2937] dark:text-[#F3F4F6]"
                    >
                      {q.prompt}
                    </label>
                  </div>

                  <textarea
                    id={`qa-input-${q.id}`}
                    rows={3}
                    value={qaAnswers[q.id] || ""}
                    readOnly={isReading}
                    disabled={isReading || isSubmitting}
                    placeholder={
                      isReading
                        ? t("qaLockedPlaceholder")
                        : q.placeholder || ""
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      proctoring.trackInputChange(`qa_${q.id}`, val);
                      setQaAnswers((prev) => ({ ...prev, [q.id]: val }));
                    }}
                    className="mt-3 w-full rounded-[6px] border border-[#E5E7EB] bg-white p-3 text-sm leading-relaxed text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#426EFF] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F8F9FB] dark:border-[#2A333E] dark:bg-[#0F141A] dark:text-[#F3F4F6] dark:disabled:bg-[#121720]"
                  />
                </section>
              ))}
            </div>
          )}
        </main>
      )}

      {/* Next Sample Confirmation Modal (Warns that current sample will be permanently burned) */}
      {showSwitchConfirm && activeSession.switches_remaining > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E5E7EB] bg-white p-6 shadow-xl dark:border-[#2A333E] dark:bg-[#1A2027]">
            <div className="flex items-start gap-3">
              <div className="text-amber-600">
                <SkipForward className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#1F2937] dark:text-[#F3F4F6]">
                  {t("switchConfirmTitle", {
                    curr: currentSampleNum,
                    next: currentSampleNum + 1,
                  })}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#6B7280] dark:text-[#9AA5B1]">
                  {t("switchConfirmDesc", {
                    curr: currentSampleNum,
                    next: currentSampleNum + 1,
                    afterLeft: Math.max(
                      0,
                      activeSession.switches_remaining - 1
                    ),
                  })}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSwitchingSample}
                onClick={() => setShowSwitchConfirm(false)}
                className="inline-flex h-10 items-center rounded-[6px] border border-[#E5E7EB] bg-white px-4 text-xs font-medium text-[#6B7280] hover:bg-[#F4F6F9] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#9AA5B1]"
              >
                {t("cancelBtn")}
              </button>
              <button
                type="button"
                disabled={isSwitchingSample}
                onClick={() => void handleConfirmNextSample()}
                className="inline-flex h-10 items-center gap-1.5 rounded-[6px] bg-[#426EFF] px-4 text-xs font-semibold text-white hover:bg-[#3158D9] disabled:opacity-60"
              >
                {isSwitchingSample && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {t(
                    isSwitchingSample
                      ? "switchingSampleBtn"
                      : "confirmSwitchBtn",
                    { next: currentSampleNum + 1 }
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
