"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import Navbar from "@/components/Navbar";
import IntakePanel from "@/components/IntakePanel";
import AuditPanel from "@/components/AuditPanel";
import Workstation, {
  type WorkstationTelemetry,
} from "@/components/Workstation";
import ReportView from "@/components/ReportView";
import {
  evaluateTask,
  fetchDemoPreset,
  fetchHealth,
  submitAudit,
} from "@/lib/api";
import type {
  AuditResponse,
  HealthResponse,
  TaskEvaluationResponse,
  WorkflowStage,
} from "@/types/api";

const INITIAL_TELEMETRY: WorkstationTelemetry = {
  tabSwitchCount: 0,
  pasteCount: 0,
  pastedCharTotal: 0,
};

export default function HomePage() {
  const { t } = useLanguage();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [currentStage, setCurrentStage] = useState<WorkflowStage>(1);
  const [maxReachedStage, setMaxReachedStage] = useState<WorkflowStage>(1);

  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [auditData, setAuditData] = useState<AuditResponse | null>(null);
  const [evaluationData, setEvaluationData] =
    useState<TaskEvaluationResponse | null>(null);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState(0);
  const [workstationTelemetry, setWorkstationTelemetry] =
    useState<WorkstationTelemetry>(INITIAL_TELEMETRY);

  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("zhizhen-theme");
    if (saved === "dark") {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    } else {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      window.localStorage.setItem("zhizhen-theme", next);
      if (next === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) {
          setHealth(res);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (active) {
          setHealthError(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoadDemo = async () => {
    setErrorMessage(null);
    setIsLoadingDemo(true);
    try {
      const preset = await fetchDemoPreset();
      setTargetRole(preset.target_role);
      setJobDescription(preset.job_description);
      setResumeText(preset.resume_text);
      setResumeFile(null);
      setCurrentStage(1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "加载演示数据失败，请检查后端服务。"
      );
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleStartAudit = async () => {
    setErrorMessage(null);
    setIsAuditing(true);
    try {
      const result = await submitAudit({
        resumeFile,
        resumeText,
        jobDescription,
        targetRole,
      });
      setAuditData(result);
      setEvaluationData(null);
      setWorkstationTelemetry(INITIAL_TELEMETRY);
      setCurrentStage(2);
      setMaxReachedStage(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "简历核验失败，请稍后重试。"
      );
    } finally {
      setIsAuditing(false);
    }
  };

  const handleProceedToWorkstation = () => {
    setErrorMessage(null);
    setCurrentStage(3);
    setMaxReachedStage((prev) => (prev < 3 ? 3 : prev));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitWorkstation = async (
    candidateSubmission: string,
    elapsedSeconds: number,
    telemetry: WorkstationTelemetry
  ) => {
    if (!auditData) return;
    setErrorMessage(null);
    setIsEvaluating(true);
    try {
      const evalRes = await evaluateTask({
        session_id: auditData.session_id,
        candidate_name: auditData.candidate_name,
        target_role: auditData.target_role,
        micro_task: auditData.micro_task,
        candidate_submission: candidateSubmission,
        time_spent_seconds: elapsedSeconds,
        audit_authenticity_score: auditData.authenticity_score,
        claims: auditData.claims,
      });
      setTimeSpentSeconds(elapsedSeconds);
      setWorkstationTelemetry(telemetry);
      setEvaluationData(evalRes);
      setCurrentStage(4);
      setMaxReachedStage(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "微工位评审失败，请稍后重试。";
      setErrorMessage(msg);
      throw err;
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleRestart = () => {
    setTargetRole("");
    setJobDescription("");
    setResumeText("");
    setResumeFile(null);
    setAuditData(null);
    setEvaluationData(null);
    setTimeSpentSeconds(0);
    setWorkstationTelemetry(INITIAL_TELEMETRY);
    setErrorMessage(null);
    setCurrentStage(1);
    setMaxReachedStage(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="zhizhen-app flex min-h-screen flex-col">
      <Navbar
        currentStage={currentStage}
        maxReachedStage={maxReachedStage}
        onSelectStage={(stage) => {
          setErrorMessage(null);
          setCurrentStage(stage);
        }}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onLoadDemo={handleLoadDemo}
        isLoadingDemo={isLoadingDemo}
        disableDemoLoader={isAuditing || isEvaluating}
        health={health}
        healthError={healthError}
        timerLocked={currentStage === 3 && !evaluationData}
      />

      <main className="flex-1">
        {currentStage === 1 && (
          <IntakePanel
            targetRole={targetRole}
            jobDescription={jobDescription}
            resumeText={resumeText}
            resumeFile={resumeFile}
            onChangeTargetRole={setTargetRole}
            onChangeJobDescription={setJobDescription}
            onChangeResumeText={setResumeText}
            onChangeResumeFile={setResumeFile}
            onLoadDemo={handleLoadDemo}
            onStartAudit={handleStartAudit}
            isLoadingDemo={isLoadingDemo}
            isAuditing={isAuditing}
            errorMessage={errorMessage}
          />
        )}

        {currentStage === 2 && auditData && (
          <AuditPanel
            auditData={auditData}
            resumeSourceText={resumeText}
            onProceedToWorkstation={handleProceedToWorkstation}
            onBackToIntake={() => setCurrentStage(1)}
          />
        )}

        {currentStage === 3 && auditData && (
          <Workstation
            auditData={auditData}
            onSubmitSolution={handleSubmitWorkstation}
            isEvaluating={isEvaluating}
            errorMessage={errorMessage}
          />
        )}

        {currentStage === 4 && auditData && evaluationData && (
          <ReportView
            auditData={auditData}
            evaluation={evaluationData}
            timeSpentSeconds={timeSpentSeconds}
            telemetry={workstationTelemetry}
            onBackToAudit={() => setCurrentStage(2)}
            onRestart={handleRestart}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#E5E7EB] bg-white py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-400">
        {t("footer")}
      </footer>
    </div>
  );
}
