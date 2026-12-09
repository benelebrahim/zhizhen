"use client";
import React, { useState } from "react";
import { Clock, Loader2, Moon, Search, Send, Sun } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import type { HealthResponse } from "@/types/api";

interface CandidateTimerControls {
  formattedTime: string; remainingSeconds: number; isSubmitting: boolean; onSubmit: () => void;
}
interface PortalHeaderProps {
  portal: "recruiter" | "candidate"; health?: HealthResponse | null; healthError?: boolean;
  candidateRoleTitle?: string; timerControls?: CandidateTimerControls | null; onSearch?: (query: string) => void;
}
export default function PortalHeader({portal, candidateRoleTitle, timerControls=null, onSearch}: PortalHeaderProps) {
  const {language,setLanguage,t}=useLanguage();
  const [searchText,setSearchText]=useState("");
  const {theme,toggleTheme}=useTheme();
  const links = ["navHome","navJobs","navCities","navAi","navSideJobs","navGovernment","navCampus","navHighPay","navOverseas","navAbroad","navAssessment","navCommunity"] as const;
  return <header className="zp-header no-print">
    <div className="zp-nav-bar"><div className="zp-nav-inner">
      <nav aria-label={t("mainNavigation")} className="zp-nav-links">
        {links.map((key)=><span key={key} className={key==="navHome" ? "is-active":""}>{t(key)}</span>)}
      </nav>
      <div className="zp-nav-tools">
        <span className="zp-hiring-link">{t("navHire")}</span>
        <div role="group" aria-label={t("langSwitchAria")} className="zp-language">
          <button type="button" aria-pressed={language==="zh"} onClick={()=>setLanguage("zh")}>中文</button>
          <button type="button" aria-pressed={language==="en"} onClick={()=>setLanguage("en")}>English</button>
        </div>
        <button type="button" className="zp-theme" onClick={toggleTheme} aria-label={t(theme==="light"?"switchDark":"switchLight")} title={t(theme==="light"?"switchDark":"switchLight")}>{theme==="light"?<Moon/>:<Sun/>}</button>
      </div>
    </div></div>
    <div className="zp-search-region">
      <form className="zp-search" role="search" onSubmit={e=>{e.preventDefault();onSearch?.(searchText);}}>
        <Search aria-hidden="true"/><input value={searchText} onChange={e=>setSearchText(e.target.value)} disabled={!onSearch} aria-label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")}/>
        <button type="submit" disabled={!onSearch}>{t("searchButton")}</button>
      </form>
      {portal==="candidate"&&candidateRoleTitle&&<p className="zp-header-role">{t("roleHeaderPrefix")}<bdi>{candidateRoleTitle}</bdi></p>}
      {portal==="candidate"&&timerControls&&<div className="zp-header-timer">
        <span><Clock/>{timerControls.formattedTime}</span><button type="button" onClick={timerControls.onSubmit} disabled={timerControls.isSubmitting}>
          {timerControls.isSubmitting?<Loader2 className="animate-spin"/>:<Send/>}{t(timerControls.isSubmitting?"submittingAssessmentBtn":"submitAssessmentBtn")}
        </button>
      </div>}
    </div>
  </header>;
}
