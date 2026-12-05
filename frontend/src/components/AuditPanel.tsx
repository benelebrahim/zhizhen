"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSearch,
  HelpCircle,
  MessageSquareQuote,
  Terminal,
} from "lucide-react";
import type {
  AuditResponse,
  ClaimCategory,
  ClaimItem,
  ClaimStatus,
} from "@/types/api";

interface AuditPanelProps {
  auditData: AuditResponse;
  resumeSourceText: string;
  onProceedToWorkstation: () => void;
  onBackToIntake: () => void;
}

const CATEGORY_LABELS: Record<ClaimCategory, string> = {
  experience: "工作经历",
  skills: "专业技能",
  metrics: "业绩指标",
  education: "教育背景",
};

const STATUS_META: Record<
  ClaimStatus,
  {
    label: string;
    badgeClass: string;
    highlightIdle: string;
    highlightActive: string;
  }
> = {
  high_risk: {
    label: "高风险存疑",
    badgeClass:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300",
    highlightIdle:
      "bg-red-100/80 text-red-950 border-b-2 border-red-400 dark:bg-red-950/70 dark:text-red-100 dark:border-red-500",
    highlightActive:
      "bg-red-200 text-red-950 ring-2 ring-red-600 rounded-sm dark:bg-red-900 dark:text-white dark:ring-red-400",
  },
  needs_probing: {
    label: "需深度追问",
    badgeClass:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
    highlightIdle:
      "bg-amber-100/80 text-amber-950 border-b-2 border-amber-400 dark:bg-amber-950/70 dark:text-amber-100 dark:border-amber-500",
    highlightActive:
      "bg-amber-200 text-amber-950 ring-2 ring-amber-600 rounded-sm dark:bg-amber-800 dark:text-white dark:ring-amber-400",
  },
  verified: {
    label: "基本可信",
    badgeClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
    highlightIdle:
      "bg-emerald-100/70 text-emerald-950 border-b-2 border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100 dark:border-emerald-500",
    highlightActive:
      "bg-emerald-200 text-emerald-950 ring-2 ring-emerald-600 rounded-sm dark:bg-emerald-800 dark:text-white dark:ring-emerald-400",
  },
};

interface TextSegment {
  text: string;
  claim?: ClaimItem;
}

function buildHighlightedSegments(
  sourceText: string,
  claims: ClaimItem[],
  selectedClaimId: string | null
): { segments: TextSegment[]; matchedClaimIds: Set<string> } {
  if (!sourceText) {
    return { segments: [], matchedClaimIds: new Set() };
  }

  interface MatchSpan {
    start: number;
    end: number;
    claim: ClaimItem;
    priority: number;
  }

  const spans: MatchSpan[] = [];
  const matchedClaimIds = new Set<string>();

  for (const claim of claims) {
    const quote = (claim.verbatim_quote || "").trim();
    if (!quote) continue;
    const idx = sourceText.indexOf(quote);
    if (idx !== -1) {
      matchedClaimIds.add(claim.id);
      spans.push({
        start: idx,
        end: idx + quote.length,
        claim,
        priority: claim.id === selectedClaimId ? 2 : 1,
      });
    }
  }

  spans.sort((a, b) => b.priority - a.priority || a.start - b.start);

  const nonOverlapping: MatchSpan[] = [];
  for (const span of spans) {
    const overlaps = nonOverlapping.some(
      (existing) => span.start < existing.end && span.end > existing.start
    );
    if (!overlaps) {
      nonOverlapping.push(span);
    }
  }

  nonOverlapping.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of nonOverlapping) {
    if (span.start > cursor) {
      segments.push({ text: sourceText.slice(cursor, span.start) });
    }
    segments.push({
      text: sourceText.slice(span.start, span.end),
      claim: span.claim,
    });
    cursor = span.end;
  }

  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }

  return { segments, matchedClaimIds };
}

export default function AuditPanel({
  auditData,
  resumeSourceText,
  onProceedToWorkstation,
  onBackToIntake,
}: AuditPanelProps) {
  const effectiveResumeText =
    auditData.extracted_resume_text?.trim() || resumeSourceText.trim();

  const initialSelected = useMemo(() => {
    const highRisk = auditData.claims.find((c) => c.status === "high_risk");
    return highRisk?.id || auditData.claims[0]?.id || null;
  }, [auditData.claims]);

  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(
    initialSelected
  );
  const [statusFilter, setStatusFilter] = useState<"all" | ClaimStatus>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const markRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (selectedClaimId && markRefs.current[selectedClaimId]) {
      markRefs.current[selectedClaimId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [selectedClaimId]);

  const counts = useMemo(() => {
    return {
      high_risk: auditData.claims.filter((c) => c.status === "high_risk").length,
      needs_probing: auditData.claims.filter((c) => c.status === "needs_probing")
        .length,
      verified: auditData.claims.filter((c) => c.status === "verified").length,
    };
  }, [auditData.claims]);

  const filteredClaims = useMemo(() => {
    if (statusFilter === "all") return auditData.claims;
    return auditData.claims.filter((c) => c.status === statusFilter);
  }, [auditData.claims, statusFilter]);

  const { segments, matchedClaimIds } = useMemo(
    () =>
      buildHighlightedSegments(
        effectiveResumeText,
        auditData.claims,
        selectedClaimId
      ),
    [effectiveResumeText, auditData.claims, selectedClaimId]
  );

  const handleCopyQuestion = async (claimId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(claimId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const scoreTone =
    auditData.authenticity_score >= 75
      ? {
          text: "text-emerald-700 dark:text-emerald-400",
          bar: "bg-emerald-600",
          label: "整体可信度良好",
        }
      : auditData.authenticity_score >= 50
      ? {
          text: "text-amber-700 dark:text-amber-400",
          bar: "bg-amber-500",
          label: "存在明显存疑点，建议重点核查",
        }
      : {
          text: "text-red-700 dark:text-red-400",
          bar: "bg-red-600",
          label: "高注水风险，强烈建议实操检验",
        };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Top Action & Candidate Context Header */}
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={onBackToIntake}
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#1D4ED8] dark:text-slate-400 dark:hover:text-blue-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回修改简历与 JD
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold text-[#0F172A] dark:text-slate-100">
              {auditData.candidate_name} · 简历声明真实性审计报告
            </h1>
            <span className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              目标岗位：{auditData.target_role}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onProceedToWorkstation}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
        >
          <Terminal className="h-4 w-4" />
          <span>进入 5 分钟微工位实测</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>简历真实度综合评分</span>
            <span>满分 100</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-bold tabular-nums ${scoreTone.text}`}>
              {auditData.authenticity_score}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              / 100
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${scoreTone.bar}`}
              style={{ width: `${auditData.authenticity_score}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {scoreTone.label}
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>高风险存疑声明</span>
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-red-700 dark:text-red-400">
            {counts.high_risk}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            涉及底层原理冲突或严重指标夸大
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>需深度追问声明</span>
            <HelpCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {counts.needs_probing}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            个人职责边界或量化口径需面试澄清
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>基本可信声明</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {counts.verified}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            与工作年限、技术栈上下文自洽
          </p>
        </div>
      </div>

      {/* Executive Summary Banner */}
      <div className="mb-6 rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
            高管核验结论摘要
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            会话编号：{auditData.session_id.slice(0, 8).toUpperCase()}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-[#0F172A] dark:text-slate-200">
          {auditData.executive_summary}
        </p>
      </div>

      {/* Main Split-Pane Audit Workspace */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Interactive Resume Verbatim Source */}
        <section className="flex flex-col rounded-lg border border-[#E5E7EB] bg-white lg:col-span-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                简历原文逐句溯源
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              点击右侧声明自动定位高亮
            </span>
          </div>

          <div className="max-h-[640px] overflow-y-auto p-4">
            <div className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-700 dark:text-slate-300">
              {segments.map((seg, idx) => {
                if (!seg.claim) {
                  return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
                }
                const isSelected = seg.claim.id === selectedClaimId;
                const meta = STATUS_META[seg.claim.status];
                return (
                  <mark
                    key={`${seg.claim.id}-${idx}`}
                    ref={(el) => {
                      if (seg.claim) {
                        markRefs.current[seg.claim.id] = el;
                      }
                    }}
                    onClick={() => seg.claim && setSelectedClaimId(seg.claim.id)}
                    title={`[${meta.label}] ${seg.claim.claim_summary}`}
                    className={`cursor-pointer px-0.5 transition-all ${
                      isSelected ? meta.highlightActive : meta.highlightIdle
                    }`}
                  >
                    {seg.text}
                  </mark>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <span>
              原文精确命中：{matchedClaimIds.size} / {auditData.claims.length} 条声明
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" /> 高风险
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> 需追问
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> 可信
              </span>
            </div>
          </div>
        </section>

        {/* Right Pane: Verbatim Citation Cards & Interview Questions */}
        <section className="flex flex-col rounded-lg border border-[#E5E7EB] bg-white lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              关键声明审计明细（共 {auditData.claims.length} 项）
            </h2>

            <div className="flex items-center gap-1 rounded-md bg-[#F8FAFC] p-0.5 text-xs dark:bg-slate-900">
              {(
                [
                  { id: "all", label: `全部 (${auditData.claims.length})` },
                  { id: "high_risk", label: `高风险 (${counts.high_risk})` },
                  {
                    id: "needs_probing",
                    label: `需追问 (${counts.needs_probing})`,
                  },
                  { id: "verified", label: `可信 (${counts.verified})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    statusFilter === tab.id
                      ? "bg-white text-[#1D4ED8] shadow-sm dark:bg-slate-800 dark:text-blue-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[640px] space-y-3 overflow-y-auto p-4">
            {filteredClaims.map((claim) => {
              const isSelected = claim.id === selectedClaimId;
              const statusMeta = STATUS_META[claim.status];
              const isExactMatched = matchedClaimIds.has(claim.id);

              return (
                <article
                  key={claim.id}
                  onClick={() => setSelectedClaimId(claim.id)}
                  className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                    isSelected
                      ? "border-[#1D4ED8] bg-[#EFF6FF]/40 dark:border-blue-500 dark:bg-blue-950/20"
                      : "border-[#E5E7EB] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#0F172A]/60 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {CATEGORY_LABELS[claim.category]}
                      </span>
                      {!isExactMatched && (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400">
                          近似引用
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {claim.id}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {claim.claim_summary}
                  </h3>

                  <div className="mt-2.5 rounded border-l-2 border-slate-400 bg-[#F8FAFC] px-3 py-2 text-xs leading-relaxed text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
                    <div className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <MessageSquareQuote className="h-3.5 w-3.5" />
                      <span>简历原话溯源</span>
                    </div>
                    “{claim.verbatim_quote}”
                  </div>

                  <div className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                      核验依据：
                    </span>
                    {claim.reasoning}
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-3 rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/80">
                    <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                        面试追问建议：
                      </span>
                      {claim.interview_question}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyQuestion(claim.id, claim.interview_question);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {copiedId === claim.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Dynamically Generated Micro-Task Preview & Launch Card */}
      <div className="rounded-lg border border-[#1D4ED8]/30 bg-white p-5 dark:border-blue-800/60 dark:bg-[#111827]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-3xl">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300">
                <Terminal className="h-3.5 w-3.5" />
                已针对最高风险声明定制微工位实战任务
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                限时 {Math.floor(auditData.micro_task.time_limit_seconds / 60)} 分钟（
                {auditData.micro_task.time_limit_seconds} 秒）
              </span>
            </div>
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              {auditData.micro_task.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {auditData.micro_task.scenario}
            </p>
          </div>

          <button
            type="button"
            onClick={onProceedToWorkstation}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            <span>启动 5 分钟微工位测评</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
