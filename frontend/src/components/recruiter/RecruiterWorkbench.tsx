"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  FileText,
  Loader2,
  Plus,
} from "lucide-react";
import PortalHeader from "@/components/PortalHeader";
import ZhiZhenLogo from "@/components/ZhiZhenLogo";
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
    cls: "border-[#BBD2FF] bg-[#F0F5FF] text-[#0052FF] dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]",
  },
  reading: {
    key: "statusReading",
    cls: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
  },
  answering: {
    key: "statusAnswering",
    cls: "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200",
  },
  in_progress: {
    key: "statusInProgress",
    cls: "border-blue-300 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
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
  const visibleSessions = sessions.filter((item) =>
    `${item.candidate_name} ${item.target_role} ${item.session_id}`
      .toLocaleLowerCase()
      .includes(sessionSearch.trim().toLocaleLowerCase())
  );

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

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FB] dark:bg-[#0B0F17]">
      <PortalHeader
        portal="recruiter"
        health={health}
        healthError={healthError}
        onSearch={setSessionSearch}
      />

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Sidebar (288px fixed on desktop, hidden in print) */}
        <aside className="no-print flex w-full shrink-0 flex-col border-b border-slate-200/90 bg-white lg:w-[288px] lg:border-b-0 lg:border-r dark:border-[#263145] dark:bg-[#131924]">
          <div className="p-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0050FD] px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#003EE0]"
            >
              <Plus className="h-4 w-4" />
              <span>{t("newCandidateAuditBtn").replace(/^\+\s*/, "")}</span>
            </button>
          </div>

          <div className="flex items-center justify-between border-y border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-[12.5px] font-medium text-slate-500 dark:border-[#263145] dark:bg-[#192130] dark:text-slate-400">
            <span>{t("sidebarListHeader")}</span>
            <span className="tabular-nums">
              {t("sidebarCount", { count: visibleSessions.length })}
            </span>
          </div>

          <div className="max-h-64 flex-1 overflow-y-auto lg:max-h-[calc(100vh-154px)]">
            {isLoadingList ? (
              <div className="flex items-center justify-center py-12 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="px-5 py-10 text-center text-[13.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t("sidebarEmptyHint")}
              </div>
            ) : visibleSessions.length === 0 ? (
              <div className="px-5 py-10 text-center text-[13.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t("noSearchResults")}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#263145]/70">
                {visibleSessions.map((item) => {
                  const isCurrent = item.session_id === activeSessionId;
                  const pill = STATUS_PILL_META[item.status] || STATUS_PILL_META.audited;
                  return (
                    <li key={item.session_id}>
                      <Link
                        href={`/recruiter/${item.session_id}`}
                        className={`block px-4 py-3.5 transition-colors ${
                          isCurrent
                            ? "border-l-[3px] border-l-[#0050FD] bg-[#EFF4FF]/80 dark:bg-[#16243D]"
                            : "hover:bg-slate-50 dark:hover:bg-[#192130]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 truncate text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                            <bdi className="truncate">{item.candidate_name}</bdi>
                            {item.integrity_risk === "high_risk" && (
                              <AlertTriangle
                                className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400"
                                aria-label={t("integrityRiskHigh")}
                              />
                            )}
                          </span>
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-[11.5px] font-medium ${pill.cls}`}
                          >
                            {t(pill.key)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[13.5px] text-slate-600 dark:text-slate-400">
                          <bdi>{item.target_role}</bdi>
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[12.5px] text-slate-400 dark:text-slate-500">
                          <span>
                            {item.combined_trust_score != null
                              ? t("trustScoreShort", {
                                  score: item.combined_trust_score,
                                })
                              : t("authenticityShort", {
                                  score: item.authenticity_score,
                                })}
                          </span>
                          <span className="tabular-nums">
                            {new Date(item.updated_at).toLocaleDateString(
                              locale,
                              { month: "2-digit", day: "2-digit" }
                            )}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Main Recruiter Workspace */}
        <main className="print-full-width min-w-0 flex-1 p-5 lg:p-8">
          {!activeSessionId ? (
            sessions.length === 0 && !isLoadingList ? (
              /* Clean Empty Startup Onboarding Card with Official ZhiZhen Logo */
              <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-slate-200/90 bg-white p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-10 dark:border-[#263145] dark:bg-[#131924]">
                <div className="flex flex-col items-start">
                  <ZhiZhenLogo variant="stacked" size="md" />

                  <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {t("emptyWelcomeTitle")}
                  </h1>
                  <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {t("emptyWelcomeDesc")}
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-5 border-t border-slate-100 pt-7 sm:grid-cols-3 dark:border-[#263145]">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        1
                      </span>
                      <h2 className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {t("emptyStep1Title")}
                      </h2>
                    </div>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {t("emptyStep1Desc")}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        2
                      </span>
                      <h2 className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {t("emptyStep2Title")}
                      </h2>
                    </div>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {t("emptyStep2Desc")}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        3
                      </span>
                      <h2 className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {t("emptyStep3Title")}
                      </h2>
                    </div>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {t("emptyStep3Desc")}
                    </p>
                  </div>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0050FD] px-6 text-[14.5px] font-medium text-white shadow-sm transition-colors hover:bg-[#003EE0]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t("newCandidateAuditBtn").replace(/^\+\s*/, "")}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mx-auto mt-12 max-w-lg rounded-xl border border-slate-200/90 bg-white p-9 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-[#263145] dark:bg-[#131924]">
                <FileText className="mx-auto h-7 w-7 text-slate-400" />
                <h2 className="mt-3.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {t("selectSessionPromptTitle")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {t("selectSessionPromptDesc")}
                </p>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#0050FD] px-5 text-sm font-medium text-white hover:bg-[#003EE0]"
                >
                  {t("newCandidateAuditBtn")}
                </button>
              </div>
            )
          ) : isLoadingSession ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#0050FD]" />
            </div>
          ) : sessionError || !activeSession ? (
            <div className="mx-auto mt-8 max-w-lg rounded-xl border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-[#131924]">
              <div className="flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localizeError(sessionError || "", t)}</span>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[1360px] space-y-5">
              {/* Active Candidate Top Bar & 3-Tab Switcher (Hidden in Print) */}
              <div className="no-print rounded-xl border border-slate-200/90 bg-white px-6 pt-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#263145] dark:bg-[#131924]">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                        <bdi>{activeSession.candidate_name}</bdi>
                      </h1>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${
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
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      {t("targetRoleLabel")}:{" "}
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        <bdi>{activeSession.target_role}</bdi>
                      </span>{" "}
                      <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                      {t("sessionIdLabel")}:{" "}
                      <span className="font-mono text-[13px]">
                        {activeSession.session_id.slice(0, 8).toUpperCase()}
                      </span>
                    </p>
                  </div>

                  <div className="text-[13px] text-slate-400 dark:text-slate-500">
                    {t("createdTimeLabel")}{" "}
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
                  role="tablist"
                  aria-label={t("sessionStepsLabel")}
                  className="flex flex-wrap gap-2 border-t border-slate-100 pt-1 dark:border-[#263145]"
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
                        className={`inline-flex h-11 items-center gap-2 border-b-2 px-3.5 text-sm font-medium transition-colors ${
                          isCurrent
                            ? "border-[#0050FD] text-[#0050FD] dark:border-[#3B82F6] dark:text-[#60A5FA]"
                            : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                            isCurrent
                              ? "bg-[#0050FD] text-white"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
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
          )}
        </main>
      </div>

      <NewCandidateDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSessionCreated={handleSessionCreated}
      />
    </div>
  );
}
