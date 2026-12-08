import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "职真 (ZhiZhen) — 企业级 AI 招聘真实性核验与反简历注水平台",
  description:
    "面向智联招聘企业客户的 AI 简历声明逐句溯源核验与 5 分钟微工位实战测评平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" dir="ltr" suppressHydrationWarning>
      <body className="font-sans min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased transition-colors duration-150 dark:bg-[#0B1120] dark:text-[#F1F5F9]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
