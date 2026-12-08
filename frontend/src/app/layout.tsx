import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";

export const metadata: Metadata = {
  title: "智联招聘 · 职真 (ZhiZhen) — 企业人才核验与实战微测评平台",
  description:
    "Zhaopin Enterprise Recruitment Verification & 5-Minute Practical Role Assessment Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" dir="ltr" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F4F6F9] font-sans text-[#222222] antialiased transition-colors duration-150 dark:bg-[#0D1117] dark:text-[#F0F4F8]">
        <ThemeProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
