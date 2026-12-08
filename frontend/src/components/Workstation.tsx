"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckSquare,
  ClipboardPaste,
  Clock,
  EyeOff,
  ListChecks,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { useLanguage, localizeError } from "@/lib/i18n";
import type { AuditResponse } from "@/types/api";

export interface WorkstationTelemetry {
  tabSwitchCount: number;
  pasteCount: number;
  pastedCharTotal: number;
}

interface WorkstationProps {
  auditData: AuditResponse;
  onSubmitSolution: (
    submission: string,
    timeSpentSeconds: number,
    telemetry: WorkstationTelemetry
  ) => Promise<void>;
  isEvaluating: boolean;
  errorMessage: string | null;
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function Workstation({
  auditData,
  onSubmitSolution,
  isEvaluating,
  errorMessage,
}: WorkstationProps) {
  const { t } = useLanguage();
  const { micro_task } = auditData;
  const totalLimitSeconds = micro_task.time_limit_seconds || 300;

  const [submission, setSubmission] = useState<string>(
    micro_task.starter_content || ""
  );
  const [remainingSeconds, setRemainingSeconds] =
    useState<number>(totalLimitSeconds);
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  // Integrity telemetry: tab-switch & paste tracking
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [pasteCount, setPasteCount] = useState(0);
  const [pastedCharTotal, setPastedCharTotal] = useState(0);

  // Drift-proof timing references (Date.now delta avoids browser tab throttling drift)
  const startTimeRef = useRef<number>(Date.now());
  const deadlineRef = useRef<number>(
    startTimeRef.current + totalLimitSeconds * 1000
  );
  const hasSubmittedRef = useRef<boolean>(false);
  const submissionRef = useRef<string>(submission);
  const telemetryRef = useRef<WorkstationTelemetry>({
    tabSwitchCount: 0,
    pasteCount: 0,
    pastedCharTotal: 0,
  });

  useEffect(() => {
    submissionRef.current = submission;
  }, [submission]);

  useEffect(() => {
    telemetryRef.current = {
      tabSwitchCount,
      pasteCount,
      pastedCharTotal,
    };
  }, [tabSwitchCount, pasteCount, pastedCharTotal]);

  const executeSubmit = useCallback(
    async (triggeredByTimer: boolean) => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      if (triggeredByTimer) {
        setAutoSubmitted(true);
      }
      const elapsedSeconds = Math.min(
        totalLimitSeconds,
        Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
      );

      try {
        await onSubmitSolution(
          submissionRef.current,
          elapsedSeconds,
          telemetryRef.current
        );
      } catch {
        // Allow retry if submission request failed
        hasSubmittedRef.current = false;
        setAutoSubmitted(false);
      }
    },
    [onSubmitSolution, totalLimitSeconds]
  );

  // Accurate Date.now() delta countdown interval
  useEffect(() => {
    const tick = () => {
      if (hasSubmittedRef.current) return;
      const msLeft = deadlineRef.current - Date.now();
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));
      setRemainingSeconds(secsLeft);

      if (msLeft <= 0 && !hasSubmittedRef.current) {
        void executeSubmit(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [executeSubmit]);

  // Tab-switch tracking via visibilitychange
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !hasSubmittedRef.current) {
        setTabSwitchCount((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Prevent accidental page reload loss while timer is active
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasSubmittedRef.current) {
        e.preventDefault();
        e.returnValue = t("leaveWarning");
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [t]);

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = e.clipboardData?.getData("text") || "";
    setPasteCount((prev) => prev + 1);
    setPastedCharTotal((prev) => prev + pastedText.length);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const nextValue =
        submission.substring(0, start) + "  " + submission.substring(end);
      setSubmission(nextValue);
      window.requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  const progressPct = Math.max(
    0,
    Math.min(100, (remainingSeconds / totalLimitSeconds) * 100)
  );

  const timerStyle =
    remainingSeconds <= 30
      ? "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
      : remainingSeconds <= 90
      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
      : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

  const lineCount = submission.split("\n").length;

  return (
    <div className="stage-shell workstation-stage">
      <div className="page-heading workstation-heading">
        <div><p className="eyebrow">{t("testEyebrow")}</p><h1 dir="auto">{micro_task.title}</h1>
          <p className="page-description">{t("candidate")}: <bdi>{auditData.candidate_name}</bdi> · <bdi>{auditData.target_role}</bdi></p></div>
        <div className="test-controls">
          <div className={`countdown ${timerStyle}`} aria-label={t("timeLimit",{minutes:Math.floor(totalLimitSeconds/60),seconds:totalLimitSeconds})}><Clock /><span dir="ltr">{formatSeconds(remainingSeconds)}</span></div>
          <button type="button" className="button button-primary" onClick={()=>void executeSubmit(false)} disabled={isEvaluating}>
            {isEvaluating ? <Loader2 className="animate-spin" /> : <Send className="icon-directional" />}
            {t(isEvaluating ? autoSubmitted ? "autoSubmitting" : "evaluating" : "submitTest")}
          </button>
        </div>
      </div>
      <div className="timer-track"><div className={remainingSeconds<=30 ? "bg-red-600" : remainingSeconds<=90 ? "bg-amber-500" : "bg-[#1D4ED8]"} style={{width:`${progressPct}%`}} /></div>
      <div className="telemetry-strip">
        <span title={t("tabHint")}><EyeOff />{t("tabSwitches",{count:tabSwitchCount})}</span>
        <span title={t("pasteHint",{count:pastedCharTotal})}><ClipboardPaste />{t("pastes",{count:pasteCount})}</span>
        <span>{t("timerNote")}</span>
      </div>
      {errorMessage && <div className="alert" role="alert"><AlertCircle /><div><strong>{t("submissionFailed")}</strong><p>{localizeError(errorMessage,t)}</p></div></div>}
      <div className="workstation-grid">
        <aside className="task-brief">
          <section><div className="section-heading"><span className="section-index">01</span><h2>{t("scenario")}</h2></div><p dir="auto">{micro_task.scenario}</p></section>
          <section><div className="section-heading"><span className="section-index">02</span><h2>{t("instructions")}</h2></div>
            <ol>{micro_task.instructions.map((item,idx)=><li key={idx}><span className="plan-number">{String(idx+1).padStart(2,"0")}</span><span dir="auto">{item}</span></li>)}</ol></section>
          <section><div className="section-heading"><span className="section-index">03</span><h2>{t("rubric")}</h2></div>
            <ul>{micro_task.evaluation_rubric.map((item,idx)=><li key={idx}><CheckSquare /><span dir="auto">{item}</span></li>)}</ul></section>
        </aside>
        <section className="answer-panel">
          <div className="editor-toolbar"><h2>{t("editor")}</h2><button type="button" className="button button-quiet" disabled={isEvaluating} onClick={()=>setSubmission(micro_task.starter_content || "")}><RotateCcw className="icon-directional" />{t("resetTemplate")}</button></div>
          <textarea aria-label={t("editor")} dir="auto" value={submission} onChange={(e)=>setSubmission(e.target.value)}
            onPaste={handleEditorPaste} onKeyDown={handleEditorKeyDown} disabled={isEvaluating} spellCheck={false} rows={22} placeholder={t("editorPlaceholder")} />
          <div className="editor-footer"><span>{t("editorStats",{lines:lineCount,chars:submission.length})}</span><span>{t("tabIndent")}</span></div>
        </section>
      </div>
    </div>
  );
}
