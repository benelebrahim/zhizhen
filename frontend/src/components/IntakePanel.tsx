"use client";

import React, { useRef, useState } from "react";
import { useLanguage, localizeError } from "@/lib/i18n";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";

interface IntakePanelProps {
  targetRole: string;
  jobDescription: string;
  resumeText: string;
  resumeFile: File | null;
  onChangeTargetRole: (val: string) => void;
  onChangeJobDescription: (val: string) => void;
  onChangeResumeText: (val: string) => void;
  onChangeResumeFile: (file: File | null) => void;
  onLoadDemo: () => Promise<void>;
  onStartAudit: () => Promise<void>;
  isLoadingDemo: boolean;
  isAuditing: boolean;
  errorMessage: string | null;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function IntakePanel({
  targetRole,
  jobDescription,
  resumeText,
  resumeFile,
  onChangeTargetRole,
  onChangeJobDescription,
  onChangeResumeText,
  onChangeResumeFile,
  onLoadDemo,
  onStartAudit,
  isLoadingDemo,
  isAuditing,
  errorMessage,
}: IntakePanelProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileSelected = (file: File | null) => {
    setFileError(null);
    if (!file) {
      onChangeResumeFile(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".pdf") && !lowerName.endsWith(".txt")) {
      setFileError("仅支持上传 .pdf 或 .txt 格式的简历文件。");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("文件大小超过 10 MB 限制，请压缩后重新上传。");
      return;
    }
    onChangeResumeFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFileSelected(droppedFile);
    }
  };

  const canSubmit =
    !isAuditing && (Boolean(resumeFile) || resumeText.trim().length > 0);

  return (
    <div className="stage-shell intake-stage">
      <div className="page-heading intake-heading">
        <div><p className="eyebrow">{t("intakeEyebrow")}</p><h1>{t("intakeTitle")}</h1><p className="page-description">{t("intakeIntro")}</p></div>
        <div className="heading-aside"><span className="format-note">{t("formats")}</span>
          <button type="button" className="button button-secondary" onClick={() => void onLoadDemo()} disabled={isLoadingDemo || isAuditing}>
            {isLoadingDemo ? <Loader2 className="animate-spin" /> : <Database />}{t("loadDemo")}
          </button><p>{t("demoNote")}</p>
        </div>
      </div>
      {(errorMessage || fileError) && <div role="alert" className="alert"><AlertCircle /><div><strong>{t("notice")}</strong><p>{localizeError(fileError || errorMessage || "", t)}</p></div></div>}
      <div className="intake-grid">
        <section className="document-panel resume-panel">
          <div className="section-heading"><span className="section-index">01</span><h2>{t("resumeTitle")}</h2>{resumeText.trim() && <span className="meta">{t("charCount", { count: resumeText.trim().length })}</span>}</div>
          <div className={`upload-zone ${dragActive ? "is-dragging" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)} onDrop={handleDrop}>
            <input ref={fileInputRef} type="file" accept=".pdf,.txt" className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0] || null)} />
            <button type="button" className="upload-trigger" onClick={() => fileInputRef.current?.click()}>
              {resumeFile ? <CheckCircle2 /> : <Upload />}
              <span><strong dir="auto">{resumeFile ? resumeFile.name : t("dropTitle")}</strong>
                <span className="meta">{resumeFile ? t("filePriority", { size: (resumeFile.size / 1024).toFixed(1) }) : t("dropHint")}</span></span>
            </button>
            {resumeFile && <button type="button" className="button button-quiet" onClick={() => { onChangeResumeFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}><Trash2 />{t("remove")}</button>}
          </div>
          <label htmlFor="resume-text-input">{t("pasteResume")}</label>
          <textarea id="resume-text-input" dir="auto" value={resumeText} onChange={(e) => onChangeResumeText(e.target.value)} placeholder={t("resumePlaceholder")} rows={14} />
        </section>
        <div className="intake-brief">
          <section className="document-panel job-panel">
            <div className="section-heading"><span className="section-index">02</span><h2>{t("jobTitle")}</h2></div>
            <label htmlFor="target-role-input">{t("roleLabel")}</label>
            <input id="target-role-input" dir="auto" type="text" value={targetRole} onChange={(e) => onChangeTargetRole(e.target.value)} placeholder={t("rolePlaceholder")} />
            <label htmlFor="jd-input">{t("jdLabel")}</label>
            <textarea id="jd-input" dir="auto" value={jobDescription} onChange={(e) => onChangeJobDescription(e.target.value)} placeholder={t("jdPlaceholder")} rows={8} />
          </section>
          <section className="assessment-plan">
            <h3>{t("checklist")}</h3>
            <ol>{(["check1", "check2", "check3"] as const).map((key, i) => <li key={key}><span className="plan-number">0{i + 1}</span><span>{t(key)}</span></li>)}</ol>
            <button type="button" className="button button-primary" onClick={() => void onStartAudit()} disabled={!canSubmit}>
              {isAuditing ? <Loader2 className="animate-spin" /> : null}<span>{t(isAuditing ? "auditing" : "startAudit")}</span>{!isAuditing && <ArrowRight className="icon-directional" />}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
