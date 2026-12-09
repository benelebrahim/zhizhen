"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Clock, Loader2, Moon, Search, Send, Sun, X } from "lucide-react";
import ZhiZhenLogo from "@/components/ZhiZhenLogo";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import type { HealthResponse } from "@/types/api";

interface CandidateTimerControls {
  formattedTime: string;
  remainingSeconds: number;
  isSubmitting: boolean;
  onSubmit: () => void;
}

interface PortalHeaderProps {
  portal: "recruiter" | "candidate";
  health?: HealthResponse | null;
  healthError?: boolean;
  candidateRoleTitle?: string;
  timerControls?: CandidateTimerControls | null;
  onSearch?: (query: string) => void;
}

export default function PortalHeader({
  portal,
  health = null,
  healthError = false,
  candidateRoleTitle,
  timerControls = null,
  onSearch,
}: PortalHeaderProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");

  const timerUrgencyClass =
    timerControls && timerControls.remainingSeconds <= 30
      ? "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
      : timerControls && timerControls.remainingSeconds <= 90
      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
      : "border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

  const subtitle =
    portal === "recruiter"
      ? t("portalBadgeRecruiter")
      : t("portalBadgeCandidate");

  return (
    <header className="no-print sticky top-0 z-30 h-16 w-full border-b border-slate-200/90 bg-white dark:border-[#263145] dark:bg-[#131924]">
      <div className="flex h-full w-full items-center justify-between gap-4 px-5 lg:px-7">
        {/* Left Brand Lockup */}
        <div className="flex min-w-0 items-center gap-3.5">
          {portal === "recruiter" ? (
            <Link
              href="/recruiter"
              className="flex items-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0050FD]/40"
            >
              <ZhiZhenLogo variant="horizontal" subtitle={subtitle} />
            </Link>
          ) : (
            <ZhiZhenLogo variant="horizontal" subtitle={subtitle} />
          )}

          {portal === "candidate" && candidateRoleTitle && (
            <div className="hidden min-w-0 items-center gap-1.5 border-l border-slate-200 pl-3.5 text-[13.5px] text-slate-500 md:flex dark:border-slate-700 dark:text-slate-400">
              <span className="shrink-0">{t("roleHeaderPrefix")}</span>
              <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                <bdi>{candidateRoleTitle}</bdi>
              </span>
            </div>
          )}
        </div>

        {/* Center Search Input (Recruiter Portal when onSearch is provided) */}
        {portal === "recruiter" && onSearch && (
          <div className="hidden max-w-sm flex-1 items-center md:flex">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  onSearch(val);
                }}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 pl-9 pr-8 text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0050FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0050FD]/15 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    onSearch("");
                  }}
                  aria-label={t("clearSearch")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-3">
          {/* Quiet service indicator for recruiter (prominent only if attention needed) */}
          {portal === "recruiter" && (
            <div
              className={`hidden items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] md:inline-flex ${
                healthError
                  ? "border border-red-200 bg-red-50 font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  : health && !health.deepseek_configured
                  ? "border border-amber-200 bg-amber-50 font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                  : "text-slate-500 dark:text-slate-400"
              }`}
              title={t(
                healthError
                  ? "apiOfflineHint"
                  : health?.deepseek_configured
                  ? "apiConnectedHint"
                  : "apiMissingKeyHint"
              )}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  healthError
                    ? "bg-red-500"
                    : health?.deepseek_configured
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
              <span>
                {t(
                  healthError
                    ? "apiOffline"
                    : health?.deepseek_configured
                    ? "apiConnected"
                    : "apiMissingKey"
                )}
              </span>
            </div>
          )}

          {portal === "candidate" && timerControls && (
            <div className="flex items-center gap-2.5 pr-1">
              <div
                className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 font-mono text-sm font-semibold tabular-nums ${timerUrgencyClass}`}
                aria-label={`${t("headerCountdownLabel")}: ${timerControls.formattedTime}`}
              >
                <Clock className="h-4 w-4 shrink-0" />
                <span>{timerControls.formattedTime}</span>
              </div>
              <button
                type="button"
                onClick={timerControls.onSubmit}
                disabled={timerControls.isSubmitting}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-[#0050FD] px-4 text-sm font-medium text-white transition-colors hover:bg-[#003EE0] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {timerControls.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {t(
                    timerControls.isSubmitting
                      ? "submittingAssessmentBtn"
                      : "submitAssessmentBtn"
                  )}
                </span>
              </button>
            </div>
          )}

          {/* Bilingual Switcher: 中文 / EN */}
          <div
            role="group"
            aria-label={t("langSwitchAria")}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[13px] dark:border-[#263145] dark:bg-[#0B0F17]"
          >
            <button
              type="button"
              aria-pressed={language === "zh"}
              onClick={() => setLanguage("zh")}
              className={`h-full rounded-md px-3 font-medium transition-all ${
                language === "zh"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-[#1E293B] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              中文
            </button>
            <button
              type="button"
              aria-pressed={language === "en"}
              onClick={() => setLanguage("en")}
              className={`h-full rounded-md px-3 font-medium transition-all ${
                language === "en"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-[#1E293B] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              EN
            </button>
          </div>

          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(theme === "light" ? "switchDark" : "switchLight")}
            title={t(theme === "light" ? "switchDark" : "switchLight")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-[#263145] dark:bg-[#192130] dark:text-slate-300 dark:hover:text-white"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
