"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Clock, Loader2, Moon, Search, Send, Sun, X } from "lucide-react";
import ZhiZhenLogo from "@/components/ZhiZhenLogo";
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
  // The candidate search lives on the recruiter list page only: it is rendered
  // only when a working onSearch handler is supplied. Candidate pages pass no
  // onSearch, so they get no search bar at all (no dead, disabled input).
  const showSearch = portal==="recruiter" && typeof onSearch==="function";
  const handleSearchChange = (value: string) => { setSearchText(value); onSearch?.(value); };
  const handleClearSearch = () => { setSearchText(""); onSearch?.(""); };
  const brand = (
    <ZhiZhenLogo
      variant="horizontal"
      size="sm"
      tone="on-blue"
      subtitle={portal === "candidate" ? t("portalBadgeCandidate") : undefined}
    />
  );
  return <header className="zp-header no-print">
    <div className="zp-nav-bar"><div className="zp-nav-inner">
      {portal==="recruiter" ? <Link href="/recruiter" className="zp-brand-link">{brand}</Link> : brand}
      <div className="zp-nav-tools">
        <div role="group" aria-label={t("langSwitchAria")} className="zp-language">
          <button type="button" aria-pressed={language==="zh"} onClick={()=>setLanguage("zh")}>中文</button>
          <button type="button" aria-pressed={language==="en"} onClick={()=>setLanguage("en")}>English</button>
        </div>
        <button type="button" className="zp-theme" onClick={toggleTheme} aria-label={t(theme==="light"?"switchDark":"switchLight")} title={t(theme==="light"?"switchDark":"switchLight")}>{theme==="light"?<Moon/>:<Sun/>}</button>
      </div>
    </div></div>
    {showSearch && <div className="zp-hero-band"><div className="zp-hero-inner">
      <div className="zp-hero-copy">
        <h2 className="zp-hero-title">{t("heroHeading")}</h2>
        <p className="zp-hero-sub">{t("heroSubheading")}</p>
      </div>
      <div className="zp-search-region">
        <form className="zp-search" role="search" onSubmit={e=>{e.preventDefault();onSearch?.(searchText);}}>
          <Search aria-hidden="true"/><input value={searchText} onChange={e=>handleSearchChange(e.target.value)} aria-label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")}/>
          {searchText && <button type="button" className="zp-search-clear" onClick={handleClearSearch} aria-label={t("clearSearch")}><X aria-hidden="true"/>{t("clearSearch")}</button>}
          <button type="submit">{t("searchButton")}</button>
        </form>
      </div>
    </div></div>}
    {portal==="candidate" && (candidateRoleTitle || timerControls) && <div className="zp-header-sub">
      {candidateRoleTitle && <p className="zp-header-role">{t("roleHeaderPrefix")}<bdi>{candidateRoleTitle}</bdi></p>}
      {timerControls && <div className="zp-header-timer">
        <span><Clock/>{timerControls.formattedTime}</span><button type="button" onClick={timerControls.onSubmit} disabled={timerControls.isSubmitting}>
          {timerControls.isSubmitting?<Loader2 className="animate-spin"/>:<Send/>}{t(timerControls.isSubmitting?"submittingAssessmentBtn":"submitAssessmentBtn")}
        </button>
      </div>}
    </div>}
  </header>;
}
