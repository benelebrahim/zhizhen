"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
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

const CATEGORY_LABELS: Record<ClaimCategory, MessageKey> = {
  experience: "experience",
  skills: "skills",
  metrics: "metrics",
  education: "education",
};

const STATUS_META: Record<
  ClaimStatus,
  {
    label: MessageKey;
    badgeClass: string;
    highlightIdle: string;
    highlightActive: string;
  }
> = {
  high_risk: {
    label: "highRisk",
    badgeClass:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300",
    highlightIdle:
      "bg-red-100/80 text-red-950 border-b-2 border-red-400 dark:bg-red-950/70 dark:text-red-100 dark:border-red-500",
    highlightActive:
      "bg-red-200 text-red-950 ring-2 ring-red-600 rounded-sm dark:bg-red-900 dark:text-white dark:ring-red-400",
  },
  needs_probing: {
    label: "needsProbing",
    badgeClass:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
    highlightIdle:
      "bg-amber-100/80 text-amber-950 border-b-2 border-amber-400 dark:bg-amber-950/70 dark:text-amber-100 dark:border-amber-500",
    highlightActive:
      "bg-amber-200 text-amber-950 ring-2 ring-amber-600 rounded-sm dark:bg-amber-800 dark:text-white dark:ring-amber-400",
  },
  verified: {
    label: "verified",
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
  const { t } = useLanguage();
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
          label: "goodScore",
        }
      : auditData.authenticity_score >= 50
      ? {
          text: "text-amber-700 dark:text-amber-400",
          bar: "bg-amber-500",
          label: "midScore",
        }
      : {
          text: "text-red-700 dark:text-red-400",
          bar: "bg-red-600",
          label: "lowScore",
        };

  const statusKey = { high_risk: "highRisk", needs_probing: "needsProbing", verified: "verified" } as const;
  return (
    <div className="stage-shell audit-stage">
      <div className="page-heading">
        <div><button type="button" className="text-button" onClick={onBackToIntake}><ArrowLeft className="icon-directional" />{t("backIntake")}</button>
          <p className="eyebrow">02 / {t("stage2")}</p><h1>{t("auditTitle")}</h1>
          <p className="page-description"><bdi>{auditData.candidate_name}</bdi> · {t("targetRole")}: <bdi>{auditData.target_role}</bdi></p></div>
        <button type="button" className="button button-primary" onClick={onProceedToWorkstation}>{t("enterTest")}<ArrowRight className="icon-directional" /></button>
      </div>
      <div className="audit-metrics">
        <div className="main-score"><span className="meta">{t("authenticity")}</span><div><strong>{auditData.authenticity_score}</strong><span>/ 100</span></div><p>{t(scoreTone.label as MessageKey)}</p>
          <div className="meter"><div className={scoreTone.bar} style={{width: `${auditData.authenticity_score}%`}} /></div></div>
        {(["high_risk","needs_probing","verified"] as const).map(status => <div className={`risk-count risk-${status}`} key={status}>
          <span>{t(statusKey[status])}</span><strong>{counts[status]}</strong><p>{t(status === "high_risk" ? "highRiskHint" : status === "needs_probing" ? "probingHint" : "verifiedHint")}</p>
        </div>)}
      </div>
      <section className="audit-summary">
        <div className="section-heading"><h2>{t("summary")}</h2><span className="meta">{t("session")}: <bdi>{auditData.session_id.slice(0,8).toUpperCase()}</bdi></span></div>
        <p dir="auto">{auditData.executive_summary}</p>
      </section>
      <div className="audit-grid">
        <section className="document-panel source-panel">
          <div className="section-heading"><span className="section-index">01</span><h2>{t("sourceTitle")}</h2></div>
          <p className="meta">{t("sourceHint")}</p>
          <div className="source-document" dir="auto">
            {segments.map((seg, idx) => {
              if (!seg.claim) return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
              const selected = seg.claim.id === selectedClaimId;
              const meta = STATUS_META[seg.claim.status];
              return <mark key={`${seg.claim.id}-${idx}`} ref={(el) => {if(seg.claim) markRefs.current[seg.claim.id]=el;}}
                role="button" tabIndex={0} aria-pressed={selected}
                onClick={() => seg.claim && setSelectedClaimId(seg.claim.id)}
                onKeyDown={(e) => {if(e.key === "Enter" || e.key === " "){e.preventDefault();if(seg.claim)setSelectedClaimId(seg.claim.id);}}}
                title={`[${t(meta.label)}] ${seg.claim.claim_summary}`}
                className={`source-mark ${selected ? meta.highlightActive : meta.highlightIdle}`}>{seg.text}</mark>;
            })}
          </div>
          <div className="source-legend"><p>{t("exactMatches",{matched:matchedClaimIds.size,total:auditData.claims.length})}</p>
            <div>{(["highRisk","needsProbing","verified"] as const).map((key,i)=><span key={key} className={`legend-${i}`}>{t(key)}</span>)}</div></div>
        </section>
        <section className="claims-panel">
          <div className="section-heading"><span className="section-index">02</span><h2>{t("claimDetails",{count:auditData.claims.length})}</h2></div>
          <div className="filter-tabs" role="group" aria-label={t("claimDetails",{count:auditData.claims.length})}>
            {(["all","high_risk","needs_probing","verified"] as const).map(status=><button key={status} type="button" aria-pressed={statusFilter === status} onClick={()=>setStatusFilter(status)}>
              {t(status === "all" ? "all" : statusKey[status])} <span>{status === "all" ? auditData.claims.length : counts[status]}</span>
            </button>)}
          </div>
          <div className="claim-list">
            {filteredClaims.map(claim=>{
              const selected=claim.id===selectedClaimId;
              const meta=STATUS_META[claim.status];
              return <article className={`claim-entry ${selected ? "is-selected" : ""}`} key={claim.id}>
                <button type="button" className="claim-select" aria-pressed={selected} onClick={()=>setSelectedClaimId(claim.id)}>
                  <span className="claim-meta"><span className={`status-label ${meta.badgeClass}`}>{t(meta.label)}</span><span>{t(CATEGORY_LABELS[claim.category])}</span>
                    {!matchedClaimIds.has(claim.id) && <span>{t("approximate")}</span>}<bdi className="claim-id">{claim.id}</bdi></span>
                  <strong dir="auto">{claim.claim_summary}</strong>
                </button>
                <blockquote><span className="meta">{t("quotation")}</span><p dir="auto">“{claim.verbatim_quote}”</p></blockquote>
                <div className="claim-reason"><h3>{t("reasoning")}</h3><p dir="auto">{claim.reasoning}</p></div>
                <div className="claim-question"><div><h3>{t("interviewQuestion")}</h3><p dir="auto">{claim.interview_question}</p></div>
                  <button type="button" className="button button-quiet" onClick={()=>void handleCopyQuestion(claim.id,claim.interview_question)}>
                    {copiedId === claim.id ? <Check /> : <Copy />}{t(copiedId === claim.id ? "copied" : "copy")}
                  </button></div>
              </article>;
            })}
          </div>
        </section>
      </div>
      <section className="task-launch"><div><p className="eyebrow">{t("taskPreview")}</p><h2 dir="auto">{auditData.micro_task.title}</h2><p dir="auto">{auditData.micro_task.scenario}</p>
        <span className="meta">{t("timeLimit",{minutes:Math.floor(auditData.micro_task.time_limit_seconds/60),seconds:auditData.micro_task.time_limit_seconds})}</span></div>
        <button type="button" className="button button-primary" onClick={onProceedToWorkstation}>{t("enterTest")}<ArrowRight className="icon-directional" /></button></section>
    </div>
  );
}
