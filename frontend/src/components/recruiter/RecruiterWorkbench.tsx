"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ClipboardCheck,
  FileSearch,
  FileText,
  Layers,
  Loader2,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import NewCandidateDrawer from "@/components/recruiter/NewCandidateDrawer";
import EvidenceAuditTab from "@/components/recruiter/EvidenceAuditTab";
import WorkSampleStudioTab from "@/components/recruiter/WorkSampleStudioTab";
import FinalHiringReportTab from "@/components/recruiter/FinalHiringReportTab";
import { localizeError, useLanguage } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import {
  fetchHealth,
  fetchRecruiterSession,
  fetchSessions,
} from "@/lib/api";
import type {
  HealthResponse,
  SessionRecord,
  SessionStatus,
  SessionSummary,
} from "@/types/api";

type RecruiterTab = "audit" | "studio" | "report";

interface RecruiterWorkbenchProps {
  activeSessionId?: string;
}

const STATUS_PILL_META: Record<
  SessionStatus,
  { key: MessageKey; cls: string }
> = {
  audited: {
    key: "statusAudited",
    cls: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  curating_samples: {
    key: "statusCurating",
    cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
  },
  published: {
    key: "statusPublished",
    cls: "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]",
  },
  reading: {
    key: "statusReading",
    cls: "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]",
  },
  answering: {
    key: "statusAnswering",
    cls: "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]",
  },
  in_progress: {
    key: "statusInProgress",
    cls: "border-[#CCD8FF] bg-[#EFF3FF] text-[#426EFF] dark:border-[#2A333E] dark:bg-[#1A2027] dark:text-[#426EFF]",
  },
  completed: {
    key: "statusCompleted",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
};

function defaultTabForStatus(status: SessionStatus): RecruiterTab {
  if (status === "completed") return "report";
  if (status === "reading" || status === "answering" || status === "in_progress") {
    return "report";
  }
  if (status === "curating_samples" || status === "published") {
    return "studio";
  }
  return "audit";
}

export default function RecruiterWorkbench({
  activeSessionId,
}: RecruiterWorkbenchProps) {
  const router = useRouter();
  const { locale, t } = useLanguage();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);

  const [activeSession, setActiveSession] = useState<SessionRecord | null>(
    null
  );
  const [isLoadingSession, setIsLoadingSession] = useState(
    Boolean(activeSessionId)
  );
  const [isPollingRefresh, setIsPollingRefresh] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<RecruiterTab>("audit");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessionSearch, setSessionSearch] = useState("");
  const visibleSessions = sessions.filter(item => `${item.candidate_name} ${item.target_role} ${item.session_id}`.toLocaleLowerCase().includes(sessionSearch.trim().toLocaleLowerCase()));

  useEffect(() => {
    let mounted = true;
    fetchHealth()
      .then((res) => {
        if (mounted) {
          setHealth(res);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (mounted) setHealthError(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const loadSessionList = useCallback(async () => {
    try {
      const list = await fetchSessions();
      setSessions(list);
    } catch {
      // Keep current list on transient polling error
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadSessionList();
  }, [loadSessionList]);

  const loadActiveSession = useCallback(
    async (id: string, preserveTab = false) => {
      setSessionError(null);
      try {
        const rec = await fetchRecruiterSession(id);
        setActiveSession((prev) => {
          if (
            prev &&
            prev.session_id === rec.session_id &&
            prev.status !== "completed" &&
            rec.status === "completed"
          ) {
            setActiveTab("report");
          } else if (!preserveTab) {
            setActiveTab(defaultTabForStatus(rec.status));
          }
          return rec;
        });
      } catch (err) {
        setSessionError(err instanceof Error ? err.message : t("errNetwork"));
      } finally {
        setIsLoadingSession(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (!activeSessionId) {
      setActiveSession(null);
      setIsLoadingSession(false);
      return;
    }
    setIsLoadingSession(true);
    void loadActiveSession(activeSessionId, false);
  }, [activeSessionId, loadActiveSession]);

  const handleRefreshAll = useCallback(async () => {
    if (!activeSessionId) {
      await loadSessionList();
      return;
    }
    setIsPollingRefresh(true);
    try {
      await Promise.all([
        loadSessionList(),
        loadActiveSession(activeSessionId, true),
      ]);
    } finally {
      setIsPollingRefresh(false);
    }
  }, [activeSessionId, loadActiveSession, loadSessionList]);

  // Lightweight 5s polling while candidate session is published, reading, or answering
  useEffect(() => {
    if (
      !activeSession ||
      (activeSession.status !== "published" &&
        activeSession.status !== "reading" &&
        activeSession.status !== "answering" &&
        activeSession.status !== "in_progress")
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      void handleRefreshAll();
    }, 5000);

    return () => window.clearInterval(timer);
  }, [activeSession, handleRefreshAll]);

  const handleSessionCreated = (created: SessionRecord) => {
    setDrawerOpen(false);
    setActiveSession(created);
    setActiveTab("audit");
    void loadSessionList();
    router.push(`/recruiter/${created.session_id}`);
  };


  return <div className="zp-app flex min-h-screen flex-col">
    <PortalHeader portal="recruiter" health={health} healthError={healthError} onSearch={activeSessionId ? undefined : setSessionSearch}/>
    <main className="zp-workbench print-full-width">
      <div className="zp-list-toolbar no-print">
        <div><h1>{t("sidebarListHeader")} <span>{t("sidebarCount",{count:sessions.length})}</span></h1></div>
        <div className="zp-toolbar-actions">
          <span className="zp-service-pill" title={t(healthError?"apiOfflineHint":health?.deepseek_configured?"apiConnectedHint":"apiMissingKeyHint")}>
            {t(healthError?"apiOffline":health?.deepseek_configured?"apiConnected":"apiMissingKey")}
          </span>
          <button type="button" onClick={()=>setDrawerOpen(true)} className="zp-primary">{t("newCandidateAuditBtn")}</button>
        </div>
      </div>
      {!activeSessionId ? <section className="zp-session-list">
        {sessionSearch.trim() && !isLoadingList ? <p className="zp-search-count">{t("searchResultsCount", {count: visibleSessions.length})}</p> : null}
        {isLoadingList ? <div className="zp-list-empty"><Loader2 className="animate-spin" aria-label={t("loadingSessions")}/></div>
        : visibleSessions.length===0 ? <p className="zp-list-empty">{t(sessionSearch.trim() ? "noSearchResults" : "emptyListText")}</p>
        : <ul>{visibleSessions.map(item=>{
          const pill=STATUS_PILL_META[item.status]||STATUS_PILL_META.audited;
          return <li key={item.session_id}>
            <Link href={`/recruiter/${item.session_id}`} className="zp-session-row">
              <div className="zp-session-identity">
                <div className="zp-session-title"><strong><bdi>{item.candidate_name}</bdi></strong><span><bdi>{item.target_role}</bdi></span>
                  {item.integrity_risk==="high_risk"&&<AlertTriangle aria-label={t("integrityRiskHigh")}/>}</div>
                <p className="zp-session-meta"><span>{t("sessionIdLabel")}: <bdi>{item.session_id.slice(0,8).toUpperCase()}</bdi></span>
                  <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString(locale,{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}</time></p>
              </div>
              <div className="zp-session-state"><span className={`zp-status ${pill.cls}`}>{t(pill.key)}</span>
                <div><span>{t("authenticityShort",{score:item.authenticity_score})}</span>
                {item.combined_trust_score!=null&&<span>{t("trustScoreShort",{score:item.combined_trust_score})}</span>}</div>
              </div>
            </Link>
          </li>;
        })}</ul>}
      </section> : (isLoadingSession ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#426EFF]" />
            </div>
          ) : sessionError || !activeSession ? (
            <div className="mx-auto mt-8 max-w-lg rounded-lg border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-[#1A2027]">
              <div className="flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localizeError(sessionError || "", t)}</span>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[1380px] space-y-4">
              {/* Active Candidate Top Bar & 3-Tab Switcher (Hidden in Print) */}
              <div className="no-print rounded-lg border border-[#E5E7EB] bg-white px-5 pt-4 dark:border-[#2A333E] dark:bg-[#1A2027]">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-lg font-bold text-[#1F2937] dark:text-[#F3F4F6]">
                        <bdi>{activeSession.candidate_name}</bdi>
                      </h1>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          (
                            STATUS_PILL_META[activeSession.status] ||
                            STATUS_PILL_META.audited
                          ).cls
                        }`}
                      >
                        {t(
                          (
                            STATUS_PILL_META[activeSession.status] ||
                            STATUS_PILL_META.audited
                          ).key
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9AA5B1]">
                      {t("targetRoleLabel")}:{" "}
                      <span className="font-medium text-[#1F2937] dark:text-[#F3F4F6]">
                        <bdi>{activeSession.target_role}</bdi>
                      </span>{" "}
                      · {t("sessionIdLabel")}:{" "}
                      <span className="font-mono">
                        {activeSession.session_id.slice(0, 8).toUpperCase()}
                      </span>
                    </p>
                  </div>

                  <div className="text-xs text-[#9CA3AF]">
                    {t("createdTimeLabel")}:{" "}
                    {new Date(activeSession.created_at).toLocaleString(locale, {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>

                {/* 3 Step-Guided Tabs */}
                <div
                  role="tablist" aria-label={t("sessionStepsLabel")}
                  className="flex flex-wrap gap-1 border-t border-[#E5E7EB] pt-1 dark:border-[#2A333E]"
                >
                  {(
                    [
                      { id: "audit", label: t("tab1Audit"), step: "1" },
                      { id: "studio", label: t("tab2Studio"), step: "2" },
                      { id: "report", label: t("tab3Report"), step: "3" },
                    ] as const
                  ).map((tab) => {
                    const isCurrent = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex h-10 items-center gap-2 border-b-2 px-4 text-xs font-semibold transition-colors ${
                          isCurrent
                            ? "border-[#426EFF] bg-[#EFF3FF]/70 text-[#426EFF] dark:border-[#426EFF] dark:bg-[#1A2027]/50 dark:text-[#426EFF]"
                            : "border-transparent text-[#6B7280] hover:text-[#1F2937] dark:text-[#9AA5B1] dark:hover:text-[#F3F4F6]"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-xs ${
                            isCurrent
                              ? "bg-[#426EFF] text-white"
                              : "bg-[#F4F6F9] text-[#6B7280] dark:bg-[#1A2027] dark:text-[#9AA5B1]"
                          }`}
                        >
                          {tab.step}
                        </span>
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeTab === "audit" && (
                <EvidenceAuditTab
                  session={activeSession}
                  onGoToStudio={() => setActiveTab("studio")}
                />
              )}

              {activeTab === "studio" && (
                <WorkSampleStudioTab
                  session={activeSession}
                  onSessionUpdated={handleRefreshAll}
                />
              )}

              {activeTab === "report" && (
                <FinalHiringReportTab
                  session={activeSession}
                  isRefreshing={isPollingRefresh}
                  onRefresh={handleRefreshAll}
                  onGoToStudio={() => setActiveTab("studio")}
                />
              )}
            </div>
          ))}
    </main>
    <NewCandidateDrawer open={drawerOpen} onClose={()=>setDrawerOpen(false)} onSessionCreated={handleSessionCreated}/>
  </div>;
}

