"use client";

import React, { useRef, useState } from "react";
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Top Enterprise Header & 1-Click Judge Demo Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-lg border border-[#E5E7EB] bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300">
              <Building2 className="h-3.5 w-3.5" />
              阶段一 · 候选人材料录入
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              支持 PDF / TXT 简历解析与文本直贴
            </span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
            反简历注水审计与 5 分钟微工位生成
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            上传候选人简历并输入智联招聘岗位 JD，系统将自动提取关键声明、逐句原声溯源，并针对最高风险声明定制 5 分钟实战测评。
          </p>
        </div>

        {/* Prominent 1-Click Judge Demo Mode Button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => void onLoadDemo()}
            disabled={isLoadingDemo || isAuditing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#1D4ED8] bg-[#EFF6FF] px-4 py-2.5 text-sm font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50"
          >
            {isLoadingDemo ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            <span>加载演示数据</span>
          </button>
          <p className="mt-1.5 text-center text-[11px] text-slate-500 sm:text-right dark:text-slate-400">
            评委一键体验 · 内置含注水指标的高级后端样本
          </p>
        </div>
      </div>

      {/* Global Error Alert */}
      {(errorMessage || fileError) && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="font-medium">操作提示</p>
            <p className="mt-0.5 text-red-700 dark:text-red-300">
              {fileError || errorMessage}
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Enterprise Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Resume Upload + Text Input */}
        <section className="flex flex-col rounded-lg border border-[#E5E7EB] bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                候选人简历来源（上传文件或粘贴原文）
              </h2>
            </div>
            {resumeText.trim() && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                已录入 {resumeText.trim().length} 字
              </span>
            )}
          </div>

          {/* Drag & Drop File Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                fileInputRef.current?.click();
              }
            }}
            className={`mb-4 cursor-pointer rounded-md border border-dashed p-4 transition-colors ${
              dragActive
                ? "border-[#1D4ED8] bg-[#EFF6FF] dark:border-blue-400 dark:bg-blue-950/30"
                : "border-slate-300 bg-[#F8FAFC] hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-600"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
            />

            {resumeFile ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                      {resumeFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {(resumeFile.size / 1024).toFixed(1)} KB · 提交时将优先解析该文件
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeResumeFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  移除
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-2 text-center">
                <Upload className="mb-1.5 h-5 w-5 text-slate-500 dark:text-slate-400" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  点击选择或拖拽简历文件至此区域
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  支持文字版 .PDF / .TXT 文件，单文件不超过 10 MB
                </p>
              </div>
            )}
          </div>

          {/* Direct Resume Textarea */}
          <label
            htmlFor="resume-text-input"
            className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            或直接粘贴简历纯文本内容
          </label>
          <textarea
            id="resume-text-input"
            value={resumeText}
            onChange={(e) => onChangeResumeText(e.target.value)}
            placeholder="请粘贴候选人完整简历文本（教育背景、工作经历、项目成果与量化指标、专业技能等），或点击「加载演示数据」快速体验..."
            rows={15}
            className="w-full flex-1 resize-y rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-900"
          />
        </section>

        {/* Right Column: Target Role & JD + Submit */}
        <section className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-4 flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                目标招聘岗位信息（智联招聘 JD）
              </h2>
            </div>

            <div className="mb-4">
              <label
                htmlFor="target-role-input"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                目标岗位名称
              </label>
              <input
                id="target-role-input"
                type="text"
                value={targetRole}
                onChange={(e) => onChangeTargetRole(e.target.value)}
                placeholder="例如：高级后端 / AI 应用架构工程师"
                className="w-full rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="jd-input"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                岗位职责与任职要求（JD）
              </label>
              <textarea
                id="jd-input"
                value={jobDescription}
                onChange={(e) => onChangeJobDescription(e.target.value)}
                placeholder="粘贴目标岗位的职责描述与核心技术要求，帮助审计引擎精准判断简历注水点与岗位胜任力边界..."
                rows={10}
                className="w-full resize-y rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Audit Scope Summary & Primary Action */}
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              核验引擎执行清单
            </h3>
            <ul className="mb-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                <span>自动提取 4–6 项关键声明，并锁定简历原文逐字片段（Verbatim Quote）</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                <span>交叉审计量化指标合理性、底层工程原理矛盾与职责边界落差</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
                <span>针对最高风险点动态生成 5 分钟（300 秒）微工位实战检验任务</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => void onStartAudit()}
              disabled={!canSubmit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
            >
              {isAuditing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在调用 DeepSeek 深度核验简历（约 10–25 秒）...</span>
                </>
              ) : (
                <>
                  <span>开始深度真实性核验</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
