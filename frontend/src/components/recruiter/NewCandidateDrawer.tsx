"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { localizeError, useLanguage } from "@/lib/i18n";
import { createSession, fetchDemoPreset, submitAudit } from "@/lib/api";
import type { SessionRecord } from "@/types/api";

interface NewCandidateDrawerProps {
  open: boolean;
  onClose: () => void;
  onSessionCreated: (session: SessionRecord) => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function NewCandidateDrawer({
  open,
  onClose,
  onSessionCreated,
}: NewCandidateDrawerProps) {
  const { language, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [candidateName, setCandidateName] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSelectFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setResumeFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".txt")) {
      setErrorMsg(t("errFileType"));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(t("errFileSize"));
      return;
    }
    setResumeFile(file);
  };

  const handleFillDemo = async () => {
    setErrorMsg(null);
    setIsLoadingDemo(true);
    try {
      const preset = await fetchDemoPreset(language);
      setCandidateName(preset.candidate_name);
      setTargetRole(preset.target_role);
      setJobDescription(preset.job_description);
      setResumeText(preset.resume_text);
      setResumeFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errDemo"));
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleRunAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeFile && !resumeText.trim()) {
      setErrorMsg(t("errEmptyResume"));
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const auditResult = await submitAudit({
        resumeFile,
        resumeText,
        jobDescription,
        targetRole,
        lang: language,
      });

      const resolvedName =
        candidateName.trim() || auditResult.candidate_name.trim();
      const resolvedRole =
        targetRole.trim() || auditResult.target_role.trim();
      const resolvedResume =
        auditResult.extracted_resume_text?.trim() || resumeText.trim();

      const created = await createSession({
        candidate_name: resolvedName,
        target_role: resolvedRole,
        job_description: jobDescription.trim(),
        resume_text: resolvedResume,
        audit_result: auditResult,
        lang: language,
      });

      // Reset form state for future audits
      setCandidateName("");
      setTargetRole("");
      setJobDescription("");
      setResumeText("");
      setResumeFile(null);

      onSessionCreated(created.session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errAudit"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit =
    !isSubmitting && (Boolean(resumeFile) || resumeText.trim().length > 0);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-audit-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#263145] dark:bg-[#131924]">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-[#263145]">
          <div>
            <h2
              id="new-audit-drawer-title"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {t("drawerTitle")}
            </h2>
            <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
              {t("drawerSubtitle")}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleFillDemo()}
              disabled={isLoadingDemo || isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-[#263145] dark:bg-[#192130] dark:text-slate-200"
            >
              {isLoadingDemo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>{t(isLoadingDemo ? "fillingDemo" : "fillDemoBtn")}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label={t("closeBtn")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-[#263145] dark:text-slate-400 dark:hover:bg-[#192130]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form
          onSubmit={(e) => void handleRunAudit(e)}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong className="font-semibold">{t("noticeTitle")}: </strong>
                  <span>{localizeError(errorMsg, t)}</span>
                </div>
              </div>
            )}

            {/* Candidate Name & Target Role */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="intake-candidate-name"
                  className="mb-1.5 block text-[13.5px] font-medium text-slate-700 dark:text-slate-200"
                >
                  {t("candidateNameLabel")}
                </label>
                <input
                  id="intake-candidate-name"
                  type="text"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder={t("candidateNamePlaceholder")}
                  disabled={isSubmitting}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0050FD] focus:outline-none focus:ring-2 focus:ring-[#0050FD]/15 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="intake-target-role"
                  className="mb-1.5 block text-[13.5px] font-medium text-slate-700 dark:text-slate-200"
                >
                  {t("roleLabel")}
                </label>
                <input
                  id="intake-target-role"
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder={t("rolePlaceholder")}
                  disabled={isSubmitting}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0050FD] focus:outline-none focus:ring-2 focus:ring-[#0050FD]/15 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-100"
                />
              </div>
            </div>

            {/* Job Description */}
            <div>
              <label
                htmlFor="intake-jd"
                className="mb-1.5 block text-[13.5px] font-medium text-slate-700 dark:text-slate-200"
              >
                {t("jdLabel")}
              </label>
              <textarea
                id="intake-jd"
                rows={5}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder={t("jdPlaceholder")}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-[14.5px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0050FD] focus:outline-none focus:ring-2 focus:ring-[#0050FD]/15 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-100"
              />
            </div>

            {/* File Upload Zone */}
            <div>
              <span className="mb-1.5 block text-[13.5px] font-medium text-slate-700 dark:text-slate-200">
                {t("resumeSectionLabel")}
              </span>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) handleSelectFile(dropped);
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-4 transition-colors ${
                  dragActive
                    ? "border-[#0050FD] bg-[#EFF4FF] dark:bg-[#16243D]"
                    : "border-slate-300 bg-slate-50/70 hover:border-slate-400 dark:border-[#263145] dark:bg-[#0B0F17]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt"
                  className="hidden"
                  onChange={(e) =>
                    handleSelectFile(e.target.files?.[0] || null)
                  }
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#0050FD] shadow-sm ring-1 ring-slate-200/80 dark:bg-[#192130] dark:text-[#60A5FA] dark:ring-[#263145]">
                    {resumeFile ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-slate-900 dark:text-slate-100">
                      {resumeFile ? resumeFile.name : t("dropTitle")}
                    </p>
                    <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                      {resumeFile
                        ? t("fileSelectedHint", {
                            size: (resumeFile.size / 1024).toFixed(1),
                          })
                        : t("dropHint")}
                    </p>
                  </div>
                </button>

                {resumeFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setResumeFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    disabled={isSubmitting}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-600 hover:text-red-600 dark:border-[#263145] dark:bg-[#131924] dark:text-slate-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t("removeFile")}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Pasted Resume Text */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="intake-resume-text"
                  className="flex items-center gap-1.5 text-[13.5px] font-medium text-slate-700 dark:text-slate-200"
                >
                  <FileText className="h-4 w-4 text-slate-400" />
                  <span>{t("pasteResumeLabel")}</span>
                </label>
                {resumeText.trim().length > 0 && (
                  <span className="text-[12.5px] text-slate-400">
                    {t("charCount", { count: resumeText.trim().length })}
                  </span>
                )}
              </div>
              <textarea
                id="intake-resume-text"
                rows={9}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder={t("resumePlaceholder")}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-[14.5px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0050FD] focus:outline-none focus:ring-2 focus:ring-[#0050FD]/15 dark:border-[#263145] dark:bg-[#0B0F17] dark:text-slate-100"
              />
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-[#263145] dark:bg-[#192130]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-[#263145] dark:bg-[#131924] dark:text-slate-300"
            >
              {t("cancelBtn")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0050FD] px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#003EE0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t(isSubmitting ? "auditingBtn" : "startAuditBtn")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
