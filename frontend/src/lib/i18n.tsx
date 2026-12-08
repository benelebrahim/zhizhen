"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { messages, type MessageKey } from "./messages";

export const languages = [
  { code: "zh", name: "中文", locale: "zh-CN" },
  { code: "en", name: "English", locale: "en" },
  { code: "es", name: "Español", locale: "es" },
  { code: "hi", name: "हिन्दी", locale: "hi" },
  { code: "ar", name: "العربية", locale: "ar" },
  { code: "fr", name: "Français", locale: "fr" },
  { code: "pt", name: "Português", locale: "pt" },
] as const;
export type Language = (typeof languages)[number]["code"];
type Params = Record<string, string | number>;
type Translator = (key: MessageKey, params?: Params) => string;
const LanguageContext = createContext<{ language: Language; setLanguage: (value: Language) => void; t: Translator; locale: string } | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, updateLanguage] = useState<Language>("zh");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("zhizhen-language");
      if (languages.some((item) => item.code === saved)) updateLanguage(saved as Language);
    } catch { /* Storage can be disabled; Chinese remains the default. */ }
  }, []);
  const setLanguage = useCallback((value: Language) => {
    updateLanguage(value);
    try { localStorage.setItem("zhizhen-language", value); } catch { /* Keep the in-memory choice. */ }
  }, []);
  const index = languages.findIndex((item) => item.code === language);
  const locale = languages[index].locale;
  const t = useCallback<Translator>((key, params = {}) => {
    const text: string = messages[key][index];
    return text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
  }, [index]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.title = t("documentTitle");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("documentDescription"));
  }, [language, locale, t]);
  const value = useMemo(() => ({ language, setLanguage, t, locale }), [language, setLanguage, t, locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required");
  return context;
}

/** Only local UI/network fallback messages are localized. Server-authored details remain verbatim. */
export function localizeError(message: string, t: Translator): string {
  const known: Record<string, MessageKey> = {
    "Failed to fetch": "networkError",
    "Load failed": "networkError",
    "NetworkError when attempting to fetch resource.": "networkError",
    "加载演示数据失败，请检查后端服务。": "demoError",
    "简历核验失败，请稍后重试。": "auditError",
    "微工位评审失败，请稍后重试。": "evaluationError",
    "参数校验失败": "validationError",
    "仅支持上传 .pdf 或 .txt 格式的简历文件。": "fileTypeError",
    "文件大小超过 10 MB 限制，请压缩后重新上传。": "fileSizeError",
  };
  if (known[message]) return t(known[message]);
  const http = message.match(/^请求失败（HTTP (\d+)），请检查后端服务状态后重试。$/);
  return http ? t("httpError", { status: http[1] }) : message;
}
