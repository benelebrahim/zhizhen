"use client";

import React from "react";
import Link from "next/link";
import { Clock, Loader2, Moon, Send, Sun } from "lucide-react";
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
}

export default function PortalHeader({
  portal,
  health = null,
  healthError = false,
  candidateRoleTitle,
  timerControls = null,
}: PortalHeaderProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  const timerUrgencyClass =
    timerControls && timerControls.remainingSeconds <= 30
      ? "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
      : timerControls && timerControls.remainingSeconds <= 90
      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
      : "border-[#BBD2FF] bg-[#F0F5FF] text-[#0052FF] dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#7EB0FF]";

  const BrandLockup = (
    <div className="flex items-center gap-2.5">
      {/* Compact Zhaopin-aligned geometric emblem with sparing #FFD200 accent */}
      <div
        className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#0052FF] text-white"
        aria-hidden="true"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3 3.5H13L5.2 12.5H13"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#FFD200]" />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[15px] font-semibold tracking-tight text-[#222222] dark:text-[#F0F4F8]">
          {portal === "recruiter" ? t("brandRecruiter") : t("brandCandidate")}
        </span>
        {portal === "recruiter" && (
          <span className="hidden rounded border border-[#D6E4FF] bg-[#F0F5FF] px-2 py-0.5 text-[11px] font-medium text-[#0052FF] sm:inline-block dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]">
            {t("portalBadgeRecruiter")}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <header className="no-print sticky top-0 z-30 h-14 w-full border-b border-[#E5E7EB] bg-white dark:border-[#2A3342] dark:bg-[#161B22]">
      <div className="flex h-full w-full items-center justify-between gap-3 px-4 lg:px-6">
        {/* Left Brand Lockup */}
        <div className="flex min-w-0 items-center gap-3">
          {portal === "recruiter" ? (
            <Link
              href="/recruiter"
              className="flex items-center focus:outline-none"
            >
              {BrandLockup}
            </Link>
          ) : (
            BrandLockup
          )}

          {portal === "candidate" && candidateRoleTitle && (
            <div className="hidden min-w-0 items-center gap-1.5 border-l border-[#E5E7EB] pl-3 text-xs text-[#666666] md:flex dark:border-[#2A3342] dark:text-[#9BA6B8]">
              <span className="shrink-0">{t("roleHeaderPrefix")}</span>
              <span className="truncate font-medium text-[#222222] dark:text-[#F0F4F8]">
                <bdi>{candidateRoleTitle}</bdi>
              </span>
            </div>
          )}
        </div>

        {/* Center Indicator */}
        {portal === "recruiter" && (
          <div className="hidden items-center gap-2 md:flex">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-2.5 py-1 text-xs text-[#666666] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#9BA6B8]"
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
            </span>
          </div>
        )}

        {/* Right Controls (Timer + Submit in active assessment, Bilingual Switcher, Theme Toggle) */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {portal === "candidate" && timerControls && (
            <div className="flex items-center gap-2 pr-1">
              <div
                className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-2.5 font-mono text-sm font-semibold tabular-nums ${timerUrgencyClass}`}
                aria-label={`${t("headerCountdownLabel")}: ${timerControls.formattedTime}`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{timerControls.formattedTime}</span>
              </div>
              <button
                type="button"
                onClick={timerControls.onSubmit}
                disabled={timerControls.isSubmitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {timerControls.isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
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

          {/* Strict Bilingual Switcher: 中文 / EN ONLY */}
          <div
            role="group"
            aria-label={t("langSwitchAria")}
            className="inline-flex h-8 items-center rounded-[6px] border border-[#E5E7EB] bg-[#F4F6F9] p-0.5 text-xs dark:border-[#2A3342] dark:bg-[#0D1117]"
          >
            <button
              type="button"
              aria-pressed={language === "zh"}
              onClick={() => setLanguage("zh")}
              className={`h-full rounded-[4px] px-2.5 font-medium transition-colors ${
                language === "zh"
                  ? "bg-[#0052FF] text-white"
                  : "text-[#666666] hover:text-[#222222] dark:text-[#9BA6B8] dark:hover:text-[#F0F4F8]"
              }`}
            >
              中文
            </button>
            <button
              type="button"
              aria-pressed={language === "en"}
              onClick={() => setLanguage("en")}
              className={`h-full rounded-[4px] px-2.5 font-medium transition-colors ${
                language === "en"
                  ? "bg-[#0052FF] text-white"
                  : "text-[#666666] hover:text-[#222222] dark:text-[#9BA6B8] dark:hover:text-[#F0F4F8]"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E5E7EB] bg-white text-[#666666] transition-colors hover:bg-[#F4F6F9] hover:text-[#222222] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#9BA6B8] dark:hover:text-[#F0F4F8]"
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
