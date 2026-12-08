"use client";

import React, { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  HelpCircle,
  Printer,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  AuditResponse,
  ClaimStatus,
  RecommendationType,
  TaskEvaluationResponse,
} from "@/types/api";
import type { WorkstationTelemetry } from "@/components/Workstation";

interface ReportViewProps {
  auditData: AuditResponse;
  evaluation: TaskEvaluationResponse;
  timeSpentSeconds: number;
  telemetry?: WorkstationTelemetry;
  onBackToAudit: () => void;
  onRestart: () => void;
}

const RECOMMENDATION_STYLES: Record<
  RecommendationType,
  {
    banner: string;
    badge: string;
    icon: React.ReactNode;
  }
> = {
  strong_hire: {
    banner:
      "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
    badge: "bg-emerald-700 text-white",
    icon: <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />,
  },
  proceed_with_caution: {
    banner:
      "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
    badge: "bg-amber-600 text-white",
    icon: <AlertTriangle className="h-5 w-5 text-amber-700 dark:text-amber-400" />,
  },
  reject: {
    banner:
      "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100",
    badge: "bg-red-700 text-white",
    icon: <XCircle className="h-5 w-5 text-red-700 dark:text-red-400" />,
  },
};

const CLAIM_STATUS_LABEL: Record<ClaimStatus, { text: MessageKey; cls: string }> = {
  high_risk: {
    text: "highRisk",
    cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900",
  },
  needs_probing: {
    text: "needsProbing",
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900",
  },
  verified: {
    text: "verified",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900",
  },
};

export default function ReportView({
  auditData,
  evaluation,
  timeSpentSeconds,
  telemetry,
  onBackToAudit,
  onRestart,
}: ReportViewProps) {
  const { t, locale } = useLanguage();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const recStyle = RECOMMENDATION_STYLES[evaluation.recommendation];

  const handleCopy = async (idx: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const formattedDate = new Date().toLocaleString(locale, {
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="stage-shell report-stage mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Top Action Bar (Hidden in Print) */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToAudit}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("backAudit")}
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            <Printer className="h-4 w-4" />
            <span>{t("print")}</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t("restart")}</span>
          </button>
        </div>
      </div>

      {/* Formal Printable Enterprise Dossier */}
      <div className="space-y-5">
        {/* Report Certificate Header */}
        <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 sm:flex-row sm:items-start dark:border-slate-800">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                <ShieldCheck className="h-4 w-4" />
                <span>{t("reportHeading")}</span>
              </div>
              <h1 className="print-text-dark text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
                <bdi>{auditData.candidate_name}</bdi>
              </h1>
              <p className="print-text-muted mt-1 text-sm text-slate-600 dark:text-slate-400">
                {t("targetRole")}: <bdi>{auditData.target_role}</bdi>
              </p>
            </div>

            <div className="print-text-muted space-y-1 text-xs text-slate-500 sm:text-right dark:text-slate-400">
              <p className="font-mono">
                {t("reportId")}: <bdi>{evaluation.session_id.slice(0, 12).toUpperCase()}</bdi>
              </p>
              <p>{t("generatedAt")}: <bdi>{formattedDate}</bdi></p>
              <p>
                {t("elapsed", {minutes: Math.floor(timeSpentSeconds / 60), seconds: timeSpentSeconds % 60, limit: Math.floor(auditData.micro_task.time_limit_seconds / 60)})}
              </p>
              {telemetry && (
                <p>
                  {t("telemetry", {tabs: telemetry.tabSwitchCount, pastes: telemetry.pasteCount, chars: telemetry.pastedCharTotal})}
                </p>
              )}
            </div>
          </div>

          {/* Recommendation Banner */}
          <div
            className={`mt-5 flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center ${recStyle.banner}`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">{recStyle.icon}</div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium opacity-80">
                    {t("recommendation")}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${recStyle.badge}`}
                  >
                    <bdi>{evaluation.recommendation_label}</bdi>
                  </span>
                </div>
                <p className="print-text-dark mt-1.5 text-sm leading-relaxed">
                  <bdi>{evaluation.hiring_manager_verdict}</bdi>
                </p>
              </div>
            </div>
          </div>

          {/* 3-Column Score Matrix */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="print-surface-subtle rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="print-text-muted text-xs font-medium text-slate-500 dark:text-slate-400">
                {t("resumeWeight")}
              </p>
              <p className="print-text-dark mt-1.5 text-3xl font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                {auditData.authenticity_score}
                <span className="ml-1 text-sm font-normal text-slate-400">
                  / 100
                </span>
              </p>
            </div>

            <div className="print-surface-subtle rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="print-text-muted text-xs font-medium text-slate-500 dark:text-slate-400">
                {t("taskWeight")}
              </p>
              <p className="print-text-dark mt-1.5 text-3xl font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                {evaluation.task_score}
                <span className="ml-1 text-sm font-normal text-slate-400">
                  / 100
                </span>
              </p>
            </div>

            <div className="print-surface-subtle rounded-lg border border-[#1D4ED8]/40 bg-[#EFF6FF] p-4 dark:border-blue-700/60 dark:bg-blue-950/30">
              <p className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
                {t("trustIndex")}
              </p>
              <p className="mt-1.5 text-3xl font-bold tabular-nums text-[#1D4ED8] dark:text-blue-300">
                {evaluation.combined_trust_score}
                <span className="ml-1 text-sm font-normal opacity-75">
                  / 100
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Rubric Breakdown */}
        <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="print-text-dark text-base font-semibold text-[#0F172A] dark:text-slate-100">
              {t("rubricBreakdown")} · <bdi>{auditData.micro_task.title}</bdi>
            </h2>
          </div>

          <div className="space-y-4">
            {evaluation.rubric_breakdown.map((item, idx) => (
              <div
                key={idx}
                className="print-surface-subtle rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="print-text-dark text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    <bdi>{item.criterion}</bdi>
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#1D4ED8] dark:text-blue-400">
                    {item.score} / 100
                  </span>
                </div>
                <div className="my-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
                <p className="print-text-muted text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <bdi>{item.comment}</bdi>
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Strengths & Gaps Two-Column Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="print-text-dark text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                {t("strengths")}
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {evaluation.strengths.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  <span className="print-text-dark leading-relaxed"><bdi>{s}</bdi></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
              <h2 className="print-text-dark text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                {t("gaps")}
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {evaluation.gaps_and_red_flags.map((g, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                  <span className="print-text-dark leading-relaxed"><bdi>{g}</bdi></span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Final Interview Follow-up Questions */}
        <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="print-text-dark text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              {t("followUp")}
            </h2>
          </div>
          <div className="space-y-2.5">
            {evaluation.follow_up_questions.map((q, idx) => (
              <div
                key={idx}
                className="print-surface-subtle flex items-start justify-between gap-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <p className="print-text-dark text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  <span className="mr-2 font-mono text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                    Q{idx + 1}
                  </span>
                  <bdi>{q}</bdi>
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(idx, q)}
                  className="no-print inline-flex shrink-0 items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      <span>{t("copied")}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>{t("copy")}</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Stage 2 Resume Claims Archive Table */}
        <section className="print-card rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="print-text-dark mb-3 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            {t("appendix")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">{t("riskLevel")}</th>
                  <th className="py-2 pr-3 font-medium">{t("coreClaim")}</th>
                  <th className="py-2 font-medium">{t("engineeringBasis")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {auditData.claims.map((claim) => {
                  const st = CLAIM_STATUS_LABEL[claim.status];
                  return (
                    <tr key={claim.id} className="align-top">
                      <td className="whitespace-nowrap py-2.5 pr-3">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-semibold ${st.cls}`}
                        >
                          {t(st.text)}
                        </span>
                      </td>
                      <td className="print-text-dark py-2.5 pr-3 font-medium text-[#0F172A] dark:text-slate-200">
                        <bdi>{claim.claim_summary}</bdi>
                      </td>
                      <td className="print-text-muted py-2.5 text-slate-600 dark:text-slate-400">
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
    </div>
  );
}
