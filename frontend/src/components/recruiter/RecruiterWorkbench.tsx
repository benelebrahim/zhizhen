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
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] dark:bg-[#0D1117]">
      <PortalHeader
        portal="recruiter"
        health={health}
        healthError={healthError}
      />

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Sidebar (272px fixed on desktop, hidden in print) */}
        <aside className="no-print flex w-full shrink-0 flex-col border-b border-[#E5E7EB] bg-white lg:w-[272px] lg:border-b-0 lg:border-r dark:border-[#2A3342] dark:bg-[#161B22]">
          <div className="p-3.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0]"
            >
              <span>{t("newCandidateAuditBtn")}</span>
            </button>
          </div>

          <div className="flex items-center justify-between border-y border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2 text-[11px] font-medium text-[#666666] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#9BA6B8]">
            <span className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#8C95A6]" />
              <span>{t("sidebarListHeader")}</span>
            </span>
            <span>{t("sidebarCount", { count: sessions.length })}</span>
          </div>

          <div className="max-h-60 flex-1 overflow-y-auto lg:max-h-[calc(100vh-146px)]">
            {isLoadingList ? (
              <div className="flex items-center justify-center py-10 text-xs text-[#8C95A6]">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs leading-relaxed text-[#8C95A6]">
                {t("sidebarEmptyHint")}
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E7EB] dark:divide-[#2A3342]">
                {sessions.map((item) => {
                  const isCurrent = item.session_id === activeSessionId;
                  const pill = STATUS_PILL_META[item.status] || STATUS_PILL_META.audited;
                  return (
                    <li key={item.session_id}>
                      <Link
                        href={`/recruiter/${item.session_id}`}
                        className={`block px-4 py-3 transition-colors ${
                          isCurrent
                            ? "border-l-[3px] border-l-[#0052FF] bg-[#F0F5FF] dark:bg-[#17253B]"
                            : "hover:bg-[#F8F9FB] dark:hover:bg-[#1C222D]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-[#222222] dark:text-[#F0F4F8]">
                            <bdi className="truncate">{item.candidate_name}</bdi>
                            {item.integrity_risk === "high_risk" && (
                              <AlertTriangle
                                className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400"
                                aria-label={t("integrityRiskHigh")}
                              />
                            )}
                          </span>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${pill.cls}`}
                          >
                            {t(pill.key)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-[#666666] dark:text-[#9BA6B8]">
                          <bdi>{item.target_role}</bdi>
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#8C95A6]">
                          <span>
                            {item.combined_trust_score != null
                              ? t("trustScoreShort", {
                                  score: item.combined_trust_score,
                                })
                              : t("authenticityShort", {
                                  score: item.authenticity_score,
                                })}
                          </span>
                          <span className="font-mono">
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
        <main className="print-full-width min-w-0 flex-1 p-4 lg:p-6">
          {!activeSessionId ? (
            sessions.length === 0 && !isLoadingList ? (
              /* Clean Empty Startup Onboarding Card (Zero Pre-Seeded Applicants) */
              <div className="mx-auto mt-6 max-w-3xl rounded-lg border border-[#E5E7EB] bg-white p-8 dark:border-[#2A3342] dark:bg-[#161B22]">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#D6E4FF] bg-[#F0F5FF] px-2.5 py-1 text-xs font-semibold text-[#0052FF] dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{t("emptyWelcomeTag")}</span>
                </span>

                <h1 className="mt-3.5 text-xl font-bold text-[#222222] dark:text-[#F0F4F8]">
                  {t("emptyWelcomeTitle")}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
                  {t("emptyWelcomeDesc")}
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A3342] dark:bg-[#0D1117]">
                    <FileSearch className="h-4 w-4 text-[#0052FF] dark:text-[#7EB0FF]" />
                    <h2 className="mt-2.5 text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                      1. {t("emptyStep1Title")}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
                      {t("emptyStep1Desc")}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A3342] dark:bg-[#0D1117]">
                    <Layers className="h-4 w-4 text-[#0052FF] dark:text-[#7EB0FF]" />
                    <h2 className="mt-2.5 text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                      2. {t("emptyStep2Title")}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
                      {t("emptyStep2Desc")}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-4 dark:border-[#2A3342] dark:bg-[#0D1117]">
                    <ClipboardCheck className="h-4 w-4 text-[#0052FF] dark:text-[#7EB0FF]" />
                    <h2 className="mt-2.5 text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                      3. {t("emptyStep3Title")}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
                      {t("emptyStep3Desc")}
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0052FF] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t("newCandidateAuditBtn").replace(/^\+\s*/, "")}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mx-auto mt-10 max-w-lg rounded-lg border border-[#E5E7EB] bg-white p-8 text-center dark:border-[#2A3342] dark:bg-[#161B22]">
                <FileText className="mx-auto h-7 w-7 text-[#0052FF] dark:text-[#7EB0FF]" />
                <h2 className="mt-3 text-base font-semibold text-[#222222] dark:text-[#F0F4F8]">
                  {t("selectSessionPromptTitle")}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
                  {t("selectSessionPromptDesc")}
                </p>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="mt-5 inline-flex h-9 items-center rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white hover:bg-[#003EE0]"
                >
                  {t("newCandidateAuditBtn")}
                </button>
              </div>
            )
          ) : isLoadingSession ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#0052FF]" />
            </div>
          ) : sessionError || !activeSession ? (
            <div className="mx-auto mt-8 max-w-lg rounded-lg border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-[#161B22]">
              <div className="flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localizeError(sessionError || "", t)}</span>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[1380px] space-y-4">
              {/* Active Candidate Top Bar & 3-Tab Switcher (Hidden in Print) */}
              <div className="no-print rounded-lg border border-[#E5E7EB] bg-white px-5 pt-4 dark:border-[#2A3342] dark:bg-[#161B22]">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-lg font-bold text-[#222222] dark:text-[#F0F4F8]">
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
                    <p className="mt-1 text-xs text-[#666666] dark:text-[#9BA6B8]">
                      {t("targetRoleLabel")}:{" "}
                      <span className="font-medium text-[#222222] dark:text-[#E2E8F0]">
                        <bdi>{activeSession.target_role}</bdi>
                      </span>{" "}
                      · {t("sessionIdLabel")}:{" "}
                      <span className="font-mono">
                        {activeSession.session_id.slice(0, 8).toUpperCase()}
                      </span>
                    </p>
                  </div>

                  <div className="text-xs text-[#8C95A6]">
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
                  role="tablist"
                  className="flex flex-wrap gap-1 border-t border-[#E5E7EB] pt-1 dark:border-[#2A3342]"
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
                            ? "border-[#0052FF] bg-[#F0F5FF]/70 text-[#0052FF] dark:border-[#3B82F6] dark:bg-[#17253B]/50 dark:text-[#8AB8FF]"
                            : "border-transparent text-[#666666] hover:text-[#222222] dark:text-[#9BA6B8] dark:hover:text-[#F0F4F8]"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                            isCurrent
                              ? "bg-[#0052FF] text-white"
                              : "bg-[#F4F6F9] text-[#666666] dark:bg-[#1C222D] dark:text-[#9BA6B8]"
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
