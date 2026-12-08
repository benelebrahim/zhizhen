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
    "Failed to fetch": "errNetwork",
    "Load failed": "errNetwork",
    "NetworkError when attempting to fetch resource.": "errNetwork",
    "加载演示数据失败，请检查后端服务。": "errDemo",
    "简历核验失败，请稍后重试。": "errAudit",
    "参数校验失败": "errValidation",
    "仅支持上传 .pdf 或 .txt 格式的简历文件。": "errFileType",
    "Only .pdf or .txt resume files are supported.": "errFileType",
    "文件大小超过 10 MB 限制，请压缩后重新上传。": "errFileSize",
    "简历文件大小超过 10 MB 限制，请压缩后重新上传。": "errFileSize",
    "Resume file exceeds the 10 MB size limit. Please compress it and try again.":
      "errFileSize",
    "请上传简历文件（.pdf / .txt）或粘贴简历文本后再发起核验。": "errEmptyResume",
    "Please upload a resume file (.pdf / .txt) or paste resume text before starting verification.":
      "errEmptyResume",
    "无法解析该 PDF 文件，文件可能已损坏或格式异常。": "errCorruptPdf",
    "Unable to parse this PDF file. It may be corrupted or invalid.": "errCorruptPdf",
    "该 PDF 文件已加密保护，请先解除密码后再上传，或直接粘贴简历文本。":
      "errEncryptedPdf",
    "This PDF file is password-protected. Unlock it first or paste the resume text directly.":
      "errEncryptedPdf",
    "未能从 PDF 中提取到有效文字（可能是纯图片扫描件），请粘贴简历文本或上传文字版 PDF。":
      "errImagePdf",
    "测评答卷已提交，请勿重复提交。": "errDuplicateSubmit",
    "Assessment has already been submitted. Duplicate submissions are rejected.":
      "errDuplicateSubmit",
    "您的 3 次选题预览机会已全部用完，当前题目已锁定，请直接开始作答。":
      "errTrialsExhausted",
    "All 3 selection trials have been used. Your 3rd choice is locked—please start the assessment.":
      "errTrialsExhausted",
    "当前已是第 3 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 3 of 3 (the final work sample); no switches remaining.":
      "errTrialsExhausted",
    "当前已是第 2 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 2 of 2 (the final work sample); no switches remaining.":
      "errTrialsExhausted",
    "当前已是第 1 题（最后一题），无法继续换题。": "errTrialsExhausted",
    "Already on Sample 1 of 1 (the final work sample); no switches remaining.":
      "errTrialsExhausted",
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

  return trimmed;
}
