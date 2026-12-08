"use client";

import React from "react";
import { languages, useLanguage, type Language } from "@/lib/i18n";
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


export default function Navbar({
  currentStage, maxReachedStage, onSelectStage, theme, onToggleTheme,
  onLoadDemo, isLoadingDemo, disableDemoLoader = false, health,
  healthError, timerLocked = false,
}: NavbarProps) {
  const { language, setLanguage, t } = useLanguage();
  const stages = [
    { id: 1, label: t("stage1") }, { id: 2, label: t("stage2") },
    { id: 3, label: t("stage3") }, { id: 4, label: t("stage4") },
  ] as const;
  return (
    <header className="app-navbar no-print">
      <div className="nav-top">
        <div className="brand">
          <ShieldCheck aria-hidden="true" />
          <div><span className="brand-name">职真 <span lang="en">ZhiZhen</span></span><span className="brand-caption">{t("brandSubtitle")}</span></div>
        </div>
        <div className="nav-utilities">
          <label className="language-control">
            <span>{t("language")}</span>
            <select aria-label={t("language")} value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
              {languages.map((item) => <option key={item.code} value={item.code} lang={item.locale}>{item.name}</option>)}
            </select>
          </label>
          <button type="button" className="button button-quiet demo-nav" onClick={() => void onLoadDemo()}
            disabled={isLoadingDemo || disableDemoLoader || timerLocked} title={t("demoTitle")}>
            {isLoadingDemo ? <Loader2 className="animate-spin" /> : <Database />}
            <span>{t("loadDemo")}</span>
          </button>
          <span className={`connection ${healthError ? "connection-offline" : ""}`}
            title={t(healthError ? "offlineHint" : health?.deepseek_configured ? "connectedHint" : "missingKeyHint")}>
            {healthError ? <WifiOff /> : <Wifi />}
            <span>{t(healthError ? "offline" : health?.deepseek_configured ? "connected" : "missingKey")}</span>
          </span>
          <button className="button button-icon" type="button" onClick={onToggleTheme}
            aria-label={t(theme === "light" ? "switchDark" : "switchLight")} title={t(theme === "light" ? "switchDark" : "switchLight")}>
            {theme === "light" ? <Moon /> : <Sun />}
          </button>
        </div>
      </div>
      <nav className="stage-navigation" aria-label={t("workflow")}>
        {stages.map((stage) => {
          const active = stage.id === currentStage;
          const completed = maxReachedStage > stage.id;
          const canClick = !timerLocked && stage.id <= maxReachedStage && !active;
          return <button key={stage.id} type="button" disabled={!canClick}
            aria-current={active ? "step" : undefined} className={`stage-link ${active ? "is-current" : ""} ${completed ? "is-complete" : ""}`}
            onClick={() => canClick && onSelectStage(stage.id)}>
            <span className="stage-number">{completed && !active ? <Check /> : String(stage.id).padStart(2, "0")}</span>
            <span>{stage.label}</span>
          </button>;
        })}
      </nav>
    </header>
  );
}
