"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileSearch,
  HelpCircle,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import type {
  ClaimCategory,
  ClaimItem,
  ClaimStatus,
  SessionRecord,
} from "@/types/api";

interface EvidenceAuditTabProps {
  session: SessionRecord;
  onGoToStudio: () => void;
}

const CATEGORY_KEYS: Record<ClaimCategory, MessageKey> = {
  experience: "catExperience",
  skills: "catSkills",
  metrics: "catMetrics",
  education: "catEducation",
};

const STATUS_STYLE: Record<
  ClaimStatus,
  {
    labelKey: MessageKey;
    badgeCls: string;
    markIdle: string;
    markActive: string;
  }
> = {
  high_risk: {
    labelKey: "highRiskLabel",
    badgeCls:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300",
    markIdle:
      "bg-red-100/80 text-red-950 border-b-2 border-red-400 dark:bg-red-950/70 dark:text-red-100 dark:border-red-500",
    markActive:
      "bg-red-200 text-red-950 ring-2 ring-red-600 rounded-[3px] dark:bg-red-900 dark:text-white dark:ring-red-400",
  },
  needs_probing: {
    labelKey: "needsProbingLabel",
    badgeCls:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
    markIdle:
      "bg-amber-100/80 text-amber-950 border-b-2 border-amber-400 dark:bg-amber-950/70 dark:text-amber-100 dark:border-amber-500",
    markActive:
      "bg-amber-200 text-amber-950 ring-2 ring-amber-600 rounded-[3px] dark:bg-amber-800 dark:text-white dark:ring-amber-400",
  },
  verified: {
    labelKey: "verifiedLabel",
    badgeCls:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
    markIdle:
      "bg-emerald-100/70 text-emerald-950 border-b-2 border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-100 dark:border-emerald-500",
    markActive:
      "bg-emerald-200 text-emerald-950 ring-2 ring-emerald-600 rounded-[3px] dark:bg-emerald-800 dark:text-white dark:ring-emerald-400",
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

export default function EvidenceAuditTab({
  session,
  onGoToStudio,
}: EvidenceAuditTabProps) {
  const { t } = useLanguage();
  const { audit_result: audit } = session;

  const sourceText =
    session.resume_text?.trim() ||
    audit.extracted_resume_text?.trim() ||
    "";

  const defaultSelected = useMemo(() => {
    const highRisk = audit.claims.find((c) => c.status === "high_risk");
    return highRisk?.id || audit.claims[0]?.id || null;
  }, [audit.claims]);

  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(
    defaultSelected
  );
  const [filter, setFilter] = useState<"all" | ClaimStatus>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const markRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    setSelectedClaimId(defaultSelected);
    setFilter("all");
  }, [session.session_id, defaultSelected]);

  useEffect(() => {
    if (selectedClaimId && markRefs.current[selectedClaimId]) {
      markRefs.current[selectedClaimId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [selectedClaimId]);

  const counts = useMemo(
    () => ({
      high_risk: audit.claims.filter((c) => c.status === "high_risk").length,
      needs_probing: audit.claims.filter((c) => c.status === "needs_probing")
        .length,
      verified: audit.claims.filter((c) => c.status === "verified").length,
    }),
    [audit.claims]
  );

  const filteredClaims = useMemo(() => {
    if (filter === "all") return audit.claims;
    return audit.claims.filter((c) => c.status === filter);
  }, [audit.claims, filter]);

  const { segments, matchedClaimIds } = useMemo(
    () => buildHighlightedSegments(sourceText, audit.claims, selectedClaimId),
    [sourceText, audit.claims, selectedClaimId]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const authScoreBarCls =
    audit.authenticity_score >= 75
      ? "bg-emerald-600"
      : audit.authenticity_score >= 50
      ? "bg-amber-500"
      : "bg-red-600";

  return (
    <div className="space-y-5">
      {/* Clean 4-Card Summary Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex items-center justify-between text-[13.5px] font-medium text-slate-500 dark:text-slate-400">
            <span>{t("authenticityScoreLabel")}</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
              {audit.authenticity_score}
            </span>
            <span className="text-sm text-slate-400">{t("outOf100")}</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${authScoreBarCls}`}
              style={{ width: `${audit.authenticity_score}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-red-700 dark:text-red-400">
              {t("highRiskLabel")}
            </span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
            {counts.high_risk}
          </p>
          <p className="mt-2 line-clamp-1 text-[13px] text-slate-500 dark:text-slate-400">
            {t("highRiskDesc")}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-amber-700 dark:text-amber-400">
              {t("needsProbingLabel")}
            </span>
            <HelpCircle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
            {counts.needs_probing}
          </p>
          <p className="mt-2 line-clamp-1 text-[13px] text-slate-500 dark:text-slate-400">
            {t("needsProbingDesc")}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-emerald-700 dark:text-emerald-400">
              {t("verifiedLabel")}
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-[28px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-50">
            {counts.verified}
          </p>
          <p className="mt-2 line-clamp-1 text-[13px] text-slate-500 dark:text-slate-400">
            {t("verifiedDesc")}
          </p>
        </div>
      </div>

      {/* Review Summary Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center dark:border-[#263145] dark:bg-[#131924]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[#0050FD] dark:text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t("execSummaryTitle")}
            </h3>
          </div>
          <p
            dir="auto"
            className="mt-1.5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300"
          >
            {audit.executive_summary}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStudio}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#0050FD] px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#003EE0]"
        >
          <span>{t("nextToStudioBtn")}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Split-Pane Layout: Left Original Resume | Right Claim Cards */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Pane: Original Resume with Inline Clickable Highlights */}
        <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] xl:col-span-5 dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-[#263145]">
            <div>
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                {t("resumeSourcePaneTitle")}
              </h3>
              <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                {t("resumeSourcePaneHint")}
              </p>
            </div>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {t("exactMatchStats", {
                matched: matchedClaimIds.size,
                total: audit.claims.length,
              })}
            </span>
          </div>

          <div
            dir="auto"
            className="max-h-[720px] flex-1 overflow-y-auto whitespace-pre-wrap break-words p-5 text-[15px] leading-[1.8] text-slate-800 dark:text-slate-200"
          >
            {segments.map((seg, idx) => {
              if (!seg.claim) {
                return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
              }
              const isSelected = seg.claim.id === selectedClaimId;
              const style = STATUS_STYLE[seg.claim.status];
              return (
                <mark
                  key={`${seg.claim.id}-${idx}`}
                  ref={(el) => {
                    if (seg.claim) markRefs.current[seg.claim.id] = el;
                  }}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => seg.claim && setSelectedClaimId(seg.claim.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (seg.claim) setSelectedClaimId(seg.claim.id);
                    }
                  }}
                  className={`cursor-pointer px-0.5 transition-all ${
                    isSelected ? style.markActive : style.markIdle
                  }`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
        </section>

        {/* Right Pane: Structured Claim Verification Cards */}
        <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] xl:col-span-7 dark:border-[#263145] dark:bg-[#131924]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#263145]">
            <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
              {t("claimsPaneTitle", { count: audit.claims.length })}
            </h3>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ["all", "high_risk", "needs_probing", "verified"] as const
              ).map((key) => {
                const active = filter === key;
                const count =
                  key === "all" ? audit.claims.length : counts[key];
                const label =
                  key === "all"
                    ? t("filterAll")
                    : t(STATUS_STYLE[key].labelKey);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(key)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                      active
                        ? "border-[#0050FD] bg-[#EFF4FF] text-[#0050FD] dark:border-[#3B82F6] dark:bg-[#16243D] dark:text-[#60A5FA]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-[#263145] dark:bg-[#192130] dark:text-slate-400"
                    }`}
                  >
                    <span>{label}</span>
                    <span className="tabular-nums opacity-75">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-h-[720px] divide-y divide-slate-100 overflow-y-auto dark:divide-[#263145]">
            {filteredClaims.map((claim) => {
              const isSelected = claim.id === selectedClaimId;
              const style = STATUS_STYLE[claim.status];
              return (
                <article
                  key={claim.id}
                  onClick={() => setSelectedClaimId(claim.id)}
                  className={`cursor-pointer p-5 transition-colors ${
                    isSelected
                      ? "border-l-[3px] border-l-[#0050FD] bg-[#EFF4FF]/40 dark:bg-[#16243D]/35"
                      : "hover:bg-slate-50/80 dark:hover:bg-[#192130]/60"
                  }`}
                >
                  {/* Top Badge Strip */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${style.badgeCls}`}
                    >
                      {t(style.labelKey)}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {t(CATEGORY_KEYS[claim.category])}
                    </span>
                    {!matchedClaimIds.has(claim.id) && (
                      <span className="inline-flex items-center rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-xs text-slate-500">
                        {t("approxMatchTag")}
                      </span>
                    )}
                  </div>

                  {/* Claim Summary */}
                  <h4
                    dir="auto"
                    className="mt-2.5 text-[16px] font-semibold leading-snug text-slate-900 dark:text-slate-100"
                  >
                    {claim.claim_summary}
                  </h4>

                  {/* Verbatim Quote */}
                  <div className="mt-3 rounded-lg border-l-2 border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600 dark:border-slate-600 dark:bg-[#0B0F17] dark:text-slate-300">
                    <span className="block text-xs font-medium text-slate-400">
                      {t("verbatimQuoteLabel")}
                    </span>
                    <p dir="auto" className="mt-1 leading-relaxed">
                      “{claim.verbatim_quote}”
                    </p>
                  </div>

                  {/* Verification Analysis */}
                  <div className="mt-3">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t("engineeringReasoningLabel")}
                    </span>
                    <p
                      dir="auto"
                      className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                    >
                      {claim.reasoning}
                    </p>
                  </div>

                  {/* Copyable Interview Question */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-3.5 flex items-start justify-between gap-3 rounded-lg border border-slate-200/90 bg-white px-4 py-3 dark:border-[#263145] dark:bg-[#0B0F17]"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#0050FD] dark:text-[#60A5FA]">
                        {t("interviewFollowUpLabel")}
                      </span>
                      <p
                        dir="auto"
                        className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200"
                      >
                        {claim.interview_question}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(claim.id, claim.interview_question)
                      }
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-[#263145] dark:bg-[#131924] dark:text-slate-300"
                    >
                      {copiedId === claim.id ? (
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
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
