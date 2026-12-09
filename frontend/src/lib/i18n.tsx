"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { messages, type MessageKey } from "./messages";
import type { SupportedLang } from "@/types/api";

export const languages = [
  { code: "zh", name: "简体中文", shortLabel: "中文", locale: "zh-CN" },
  { code: "en", name: "English", shortLabel: "EN", locale: "en-US" },
] as const;

export type Language = SupportedLang;
type Params = Record<string, string | number>;
export type Translator = (key: MessageKey, params?: Params) => string;

interface LanguageContextValue {
  language: Language;
  setLanguage: (value: Language) => void;
  toggleLanguage: () => void;
  t: Translator;
  locale: string;
}

const STORAGE_KEY = "zhizhen-language";
const COOKIE_KEY = "zhizhen_lang";

function readCookieLang(): Language | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)zhizhen_lang=(zh|en)(?:;|$)/);
  return match ? (match[1] as Language) : null;
}

function writeCookieLang(lang: Language): void {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_KEY}=${lang}; path=/; max-age=31536000; SameSite=Lax`;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, updateLanguage] = useState<Language>("zh");

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryLang = urlParams.get("lang");
      if (queryLang === "zh" || queryLang === "en") {
        updateLanguage(queryLang);
        window.localStorage.setItem(STORAGE_KEY, queryLang);
        writeCookieLang(queryLang);
        return;
      }

      const cookieLang = readCookieLang();
      if (cookieLang === "zh" || cookieLang === "en") {
        updateLanguage(cookieLang);
        return;
      }

      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "zh" || saved === "en") {
        updateLanguage(saved);
        writeCookieLang(saved);
      }
    } catch {
      // Fallback to Simplified Chinese ("zh")
    }
  }, []);

  const setLanguage = useCallback((value: Language) => {
    const clean: Language = value === "en" ? "en" : "zh";
    updateLanguage(clean);
    try {
      window.localStorage.setItem(STORAGE_KEY, clean);
    } catch {
      // Ignore storage errors
    }
    writeCookieLang(clean);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("lang")) {
        url.searchParams.set("lang", clean);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore URL replace errors
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "zh" ? "en" : "zh");
  }, [language, setLanguage]);

  const index = language === "en" ? 1 : 0;
  const locale = language === "en" ? "en-US" : "zh-CN";

  const t = useCallback<Translator>(
    (key, params = {}) => {
      const pair = messages[key];
      const text = pair ? pair[index] : String(key);
      return text.replace(/\{(\w+)\}/g, (match, name: string) =>
        String(params[name] ?? match)
      );
    },
    [index]
  );

  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    document.documentElement.dir = "ltr";
    const isCandidateRoute =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/assess");
    document.title = t(
      isCandidateRoute ? "candidateDocTitle" : "recruiterDocTitle"
    );
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        t(isCandidateRoute ? "candidateDocDesc" : "recruiterDocDesc")
      );
  }, [language, t]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t, locale }),
    [language, setLanguage, toggleLanguage, t, locale]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("LanguageProvider is required");
  }
  return context;
}

export function localizeError(message: string, t: Translator): string {
  const trimmed = (message || "").trim();
  if (!trimmed) return "";

  const exactMap: Record<string, MessageKey> = {
    "服务端尚未配置 DEEPSEEK_API_KEY，请在 .env 文件中完成配置后重试。": "errMissingKey",
    "DEEPSEEK_API_KEY is not configured on the server. Please configure .env and retry.": "errMissingKey",
    "DeepSeek API 密钥无效或已过期（HTTP 401），请检查 .env 中的 DEEPSEEK_API_KEY 配置。": "errInvalidKey",
    "DeepSeek API key is invalid or expired (HTTP 401). Please check DEEPSEEK_API_KEY in .env.": "errInvalidKey",
    "DeepSeek API 账户余额不足（HTTP 402），请在 DeepSeek 开放平台充值或更换有效密钥后重试。": "errBalance",
    "DeepSeek API account has insufficient balance (HTTP 402). Please top up or update DEEPSEEK_API_KEY.": "errBalance",
    "请上传简历文件（.pdf / .txt）或粘贴简历文本后再发起核验。": "errEmptyResume",
    "Please upload a resume file (.pdf / .txt) or paste resume text before starting verification.": "errEmptyResume",
    "测评题库已锁定发布，无法重新生成题目。": "backendError02",
    "Work samples are already published and locked; regeneration is disabled.": "backendError02",
    "测评题库已发布锁定，无法继续编辑或更改采纳状态。": "backendError03",
    "Work samples are already published and locked; editing is disabled.": "backendError03",
    "测评题库已发布锁定，无法删除题目。": "backendError04",
    "Work samples are already published and locked; deleting slots is disabled.": "backendError04",
    "至少需保留 1 道实战微测评题目，无法删除最后一个题位。": "backendError05",
    "At least 1 work sample must be kept; cannot remove the only remaining slot.": "backendError05",
    "候选人已开始或已完成测评，无法重复发布。": "backendError06",
    "Candidate has already started or completed this assessment.": "backendError06",
    "发布前至少需配置并采纳 1 道实战微测评题目（最多 3 道）。": "backendError07",
    "At least 1 work sample must be configured and approved before publishing (max 3).": "backendError07",
    "发布前请至少确认采纳 1 道实战微测评题目（1 至 3 道）。": "backendError08",
    "Approve between 1 and 3 work samples before publishing.": "backendError08",
    "该岗位实战微测评尚未开放，请联系招聘方获取最新链接。": "backendError09",
    "This role assessment has not been published yet. Please contact the hiring team.": "backendError09",
    "本次测评已提交完成。": "backendError15",
    "This assessment has already been submitted.": "backendError15",
    "该测评尚未开放。": "backendError11",
    "This assessment is not yet open.": "backendError11",
    "测评题目配置异常。": "backendError12",
    "No work samples configured.": "backendError12",
    "仅可在 2 分钟阅读阶段切换进入 5 分钟正式作答阶段。": "backendError14",
    "Answering phase can only be started while in the 2-minute reading phase.": "backendError14",
    "请先开始进入测评后再进行换题操作。": "backendError16",
    "You must begin the assessment before switching samples.": "backendError16",
    "测评答卷已提交，请勿重复提交。": "errDuplicateSubmit",
    "Assessment has already been submitted. Duplicate submissions are rejected.": "errDuplicateSubmit",
    "请先进入正式测评后再提交。": "backendError18",
    "Please begin the assessment before submitting.": "backendError18",
    "未找到当前激活的测评题目。": "backendError19",
    "Active work sample record not found.": "backendError19",
    "仅支持上传 .pdf 或 .txt 格式的简历文件。": "errFileType",
    "Only .pdf or .txt resume files are supported.": "errFileType",
    "上传的简历文件为空，请检查文件后重新上传。": "backendError21",
    "The uploaded resume file is empty. Please select a valid file.": "backendError21",
    "简历文件大小超过 10 MB 限制，请压缩后重新上传。": "errFileSize",
    "Resume file exceeds the 10 MB size limit. Please compress it and try again.": "errFileSize",
    "文本文件内容为空，无法进行真实性核验。": "backendError23",
    "The text file has no readable content.": "backendError23",
    "无法解析该 PDF 文件，文件可能已损坏或格式异常。": "errCorruptPdf",
    "Unable to parse this PDF file. It may be corrupted or invalid.": "errCorruptPdf",
    "未能从 PDF 中提取到有效文字（可能是纯图片扫描件），请粘贴简历文本或上传文字版 PDF。": "errImagePdf",
    "No selectable text was found in this PDF (it may be a scanned image). Please paste the text or upload a text-based PDF.": "backendError25",
    "该 PDF 文件已加密保护，请先解除密码后再上传，或直接粘贴简历文本。": "errEncryptedPdf",
    "This PDF file is password-protected. Unlock it first or paste the resume text directly.": "errEncryptedPdf",
    "Failed to fetch": "errNetwork",
    "Load failed": "errNetwork",
    "NetworkError when attempting to fetch resource.": "errNetwork",
    "加载演示数据失败，请检查后端服务。": "errDemo",
    "简历核验失败，请稍后重试。": "errAudit",
    "参数校验失败": "errValidation",
    "文件大小超过 10 MB 限制，请压缩后重新上传。": "errFileSize",
    "您的 3 次选题预览机会已全部用完，当前题目已锁定，请直接开始作答。": "errTrialsExhausted",
    "All 3 selection trials have been used. Your 3rd choice is locked—please start the assessment.": "errTrialsExhausted",
    "当前已是第 3 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 3 of 3 (the final work sample); no switches remaining.": "errTrialsExhausted",
    "当前已是第 2 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 2 of 2 (the final work sample); no switches remaining.": "errTrialsExhausted",
    "当前已是第 1 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 1 of 1 (the final work sample); no switches remaining.": "errTrialsExhausted",
  };

  if (exactMap[trimmed]) {
    return t(exactMap[trimmed]);
  }

  const httpZh = trimmed.match(/^请求失败（HTTP (\d+)）/);
  if (httpZh) {
    return t("errHttpStatus", { status: httpZh[1] });
  }
  const httpEn = trimmed.match(/^Request failed \(HTTP (\d+)\)/);
  if (httpEn) {
    return t("errHttpStatus", { status: httpEn[1] });
  }

  if (/not found|不存在|未找到.*会话/i.test(trimmed)) return t("errNotFound");
  if (/403|forbidden|unauthorized|token|无权|令牌|权限/i.test(trimmed)) return t("errForbidden");
  if (/validation|field required|input should|参数|校验|字段/i.test(trimmed)) return t("errValidation");
  if (/telemetry|active reading or answering/i.test(trimmed)) return t("errTelemetry");
  if (/already completed/i.test(trimmed)) return t("errDuplicateSubmit");
  const upstream = trimmed.match(/(?:Upstream: |上游错误：)([^)）]+)/);
  if (upstream) return t("errUpstream", {detail:localizeError(upstream[1], t)});
  // Only server errors enter this helper; never pass candidate or AI content here.
  return t("errUnknown");
}

export function localizeSystemDetail(detail: string, t: Translator): string {
  const shortcuts: Record<string,string> = {
    "PrintScreen":"PrintScreen", "Ctrl+P":"Ctrl+P", "Ctrl+Shift+S":"Ctrl+Shift+S",
    "Meta+Shift+3":"Meta+Shift+3", "Meta+Shift+4":"Meta+Shift+4"
  };
  const shortcut=Object.keys(shortcuts).find(value=>detail.includes(value));
  return shortcut || detail;
}
export function localizeTranscriptLine(line: string, t: Translator, format?: string): string {
  // Plain answers and code are candidate content, including text resembling a label.
  if (format !== "multi_select" && format !== "structured_qa") return line;
  return line.replace(/^(?:\[Objective Multi-Select Score:\s*|【选择题客观命中得分：)(\d+\/100)[\]】]$/, "[" + t("transcriptObjective") + ": $1]")
    .replace(/^(\s*)(?:Selected:|候选人选择：)/, "$1" + t("transcriptSelected") + ":")
    .replace(/^(\s*)(?:Candidate Rationale:|补充依据：)/, "$1" + t("transcriptRationale") + ":")
    .replace(/^(\s*)(?:Answer Key:|标准答案：)/, "$1" + t("transcriptCorrect") + ":")
    .replace(/^(?:Overall Rationale:|整体说明：)/, t("transcriptOverall") + ":")
    .replace(/^(?:Answer:|作答：)/, t("transcriptAnswer") + ":");
}
