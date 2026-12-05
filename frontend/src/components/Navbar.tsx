"use client";

import React from "react";
import {
  Check,
  Database,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { HealthResponse, WorkflowStage } from "@/types/api";

interface NavbarProps {
  currentStage: WorkflowStage;
  maxReachedStage: WorkflowStage;
  onSelectStage: (stage: WorkflowStage) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLoadDemo: () => Promise<void>;
  isLoadingDemo: boolean;
  disableDemoLoader?: boolean;
  health: HealthResponse | null;
  healthError: boolean;
  timerLocked?: boolean;
}

const STAGES: { id: WorkflowStage; label: string }[] = [
  { id: 1, label: "简历录入" },
  { id: 2, label: "声明溯源" },
  { id: 3, label: "5分钟微工位" },
  { id: 4, label: "终审报告" },
];

export default function Navbar({
  currentStage,
  maxReachedStage,
  onSelectStage,
  theme,
  onToggleTheme,
  onLoadDemo,
  isLoadingDemo,
  disableDemoLoader = false,
  health,
  healthError,
  timerLocked = false,
}: NavbarProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#E5E7EB] bg-white dark:border-slate-800 dark:bg-[#0F172A]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
            <ShieldCheck className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
                职真 ZhiZhen
              </span>
              <span className="hidden rounded border border-[#E5E7EB] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                智联招聘企业核验版
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 xl:block dark:text-slate-400">
              企业级 AI 简历真实性审计与微工位实测平台
            </p>
          </div>
        </div>

        {/* 4-Stage Stepper */}
        <nav
          aria-label="核验流程步骤"
          className="hidden items-center gap-1 lg:flex"
        >
          {STAGES.map((stage, index) => {
            const isActive = currentStage === stage.id;
            const isCompleted = maxReachedStage > stage.id;
            const canClick =
              !timerLocked &&
              stage.id <= maxReachedStage &&
              stage.id !== currentStage;

            return (
              <React.Fragment key={stage.id}>
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && onSelectStage(stage.id)}
                  className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300"
                      : canClick
                      ? "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      : "cursor-default text-slate-400 dark:text-slate-500"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                      isActive
                        ? "bg-[#1D4ED8] text-white"
                        : isCompleted
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {isCompleted && !isActive ? (
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    ) : (
                      stage.id
                    )}
                  </span>
                  <span>{stage.label}</span>
                </button>
                {index < STAGES.length - 1 && (
                  <div className="h-px w-3 bg-[#E5E7EB] dark:bg-slate-700" />
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right Utility Controls: Demo Loader + Health Pill + Theme Toggle */}
        <div className="flex items-center gap-2">
          {/* 1-Click Judge Demo Loader Button */}
          <button
            type="button"
            onClick={() => void onLoadDemo()}
            disabled={isLoadingDemo || disableDemoLoader || timerLocked}
            title="一键加载智联招聘内置演示简历与岗位 JD"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#1D4ED8] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50"
          >
            {isLoadingDemo ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )}
            <span>加载演示数据</span>
          </button>

          {/* DeepSeek China Direct Health Pill */}
          <div
            title={
              healthError
                ? "后端服务未连接，请确认 FastAPI 服务已启动"
                : health?.deepseek_configured
                ? "已直连 DeepSeek 官方大陆节点，无需 VPN"
                : "后端已连接，但尚未检测到有效 DEEPSEEK_API_KEY"
            }
            className={`hidden h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium md:flex ${
              healthError
                ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                : health?.deepseek_configured
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
            }`}
          >
            {healthError ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : (
              <Wifi className="h-3.5 w-3.5" />
            )}
            <span>
              {healthError
                ? "后端离线"
                : health?.deepseek_configured
                ? "免VPN直连"
                : "待配密钥"}
            </span>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "light" ? "切换为深色模式" : "切换为浅色模式"}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {theme === "light" ? (
              <>
                <Moon className="h-4 w-4 text-slate-600" />
                <span className="hidden sm:inline">深色</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">浅色</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile compact stepper */}
      <div className="flex items-center justify-between border-t border-[#E5E7EB] px-4 py-2 lg:hidden dark:border-slate-800">
        {STAGES.map((stage) => {
          const isActive = currentStage === stage.id;
          const isDone = maxReachedStage > stage.id;
          return (
            <div
              key={stage.id}
              className={`flex items-center gap-1.5 text-xs ${
                isActive
                  ? "font-semibold text-[#1D4ED8] dark:text-blue-400"
                  : isDone
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              <span>{stage.id}.</span>
              <span>{stage.label}</span>
            </div>
          );
        })}
      </div>
    </header>
  );
}
