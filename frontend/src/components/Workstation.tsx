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
        e.returnValue = "微工位限时测评正在进行中，离开页面将丢失当前作答进度。";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Workstation Header & Countdown Bar */}
      <div className="mb-5 rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300">
                <Terminal className="h-3.5 w-3.5" />
                阶段三 · 5 分钟微工位实战测评
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                候选人：{auditData.candidate_name} · {auditData.target_role}
              </span>
            </div>
            <h1 className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
              {micro_task.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Integrity Telemetry Badges (Tab-switch & Paste) */}
            <div
              title="记录评测期间切换浏览器标签页或最小化窗口次数"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium ${
                tabSwitchCount > 0
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                  : "border-[#E5E7EB] bg-[#F8FAFC] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>切屏：{tabSwitchCount} 次</span>
            </div>

            <div
              title={`记录作答区粘贴次数（累计 ${pastedCharTotal} 字符）`}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium ${
                pasteCount > 0
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                  : "border-[#E5E7EB] bg-[#F8FAFC] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>粘贴：{pasteCount} 次</span>
            </div>

            {/* Live Drift-Proof Countdown */}
            <div
              className={`flex items-center gap-2 rounded-md border px-3.5 py-2 font-mono text-base font-bold tabular-nums ${timerStyle}`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatSeconds(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => void executeSubmit(false)}
              disabled={isEvaluating}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isEvaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {autoSubmitted
                      ? "时间已到，正在自动交卷评审..."
                      : "正在生成终审报告..."}
                  </span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>提交作答并生成终审报告</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-300 ${
              remainingSeconds <= 30
                ? "bg-red-600"
                : remainingSeconds <= 90
                ? "bg-amber-500"
                : "bg-[#1D4ED8]"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="font-medium">提交评审失败</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Split Workstation: Left Prompt Brief + Right Monospace Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Scenario, Instructions, Evaluation Rubric */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                真实业务场景与问题背景
              </h2>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {micro_task.scenario}
            </p>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                具体作答要求
              </h2>
            </div>
            <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {micro_task.instructions.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                终审评分维度（透明规则）
              </h2>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {micro_task.evaluation_rubric.map((criterion, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <span className="font-mono font-semibold text-[#1D4ED8] dark:text-blue-400">
                    0{idx + 1}
                  </span>
                  <span className="leading-relaxed">{criterion}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Right Pane: Code / Architecture Answer Editor */}
        <section className="flex flex-col rounded-lg border border-[#E5E7EB] bg-white lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                微工位作答区（支持代码 / SQL / 架构设计说明）
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {lineCount} 行 · {submission.length} 字符
              </span>
              <button
                type="button"
                disabled={isEvaluating}
                onClick={() => setSubmission(micro_task.starter_content || "")}
                className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置模板
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col p-4">
            <textarea
              aria-label="微工位实战作答编辑器"
              value={submission}
              onChange={(e) => setSubmission(e.target.value)}
              onPaste={handleEditorPaste}
              onKeyDown={handleEditorKeyDown}
              disabled={isEvaluating}
              spellCheck={false}
              rows={22}
              placeholder="请在此处直接修正代码、编写排查步骤或补充生产级架构设计..."
              className="w-full flex-1 resize-y rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-4 font-mono text-[13px] leading-6 text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8] disabled:opacity-60 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-100 dark:focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <span>
              倒计时归零（00:00）后将自动交卷；系统已开启防切屏与粘贴行为记录。
            </span>
            <span>支持 Tab 键缩进</span>
          </div>
        </section>
      </div>
    </div>
  );
}
