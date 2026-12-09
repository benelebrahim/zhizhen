"use client";

import React from "react";

interface ZhiZhenLogoProps {
  /**
   * "horizontal": Shield mark + clean horizontal wordmark
   * "stacked": Official full vertical lockup (Shield + 职真 + ZhiZhen) with transparent background
   * "mark": Shield emblem alone
   */
  variant?: "horizontal" | "stacked" | "mark";
  size?: "sm" | "md" | "lg";
  tone?: "default" | "on-blue";
  label?: string;
  subtitle?: string;
  className?: string;
}

export default function ZhiZhenLogo({
  variant = "horizontal",
  size = "md",
  tone = "default",
  label,
  subtitle,
  className = "",
}: ZhiZhenLogoProps) {
  if (variant === "mark") {
    const dim = size === "sm" ? 28 : size === "lg" ? 44 : 34;
    return (
      <img
        src="/zhizhen-mark.png"
        alt={label || "职真 ZhiZhen"}
        width={dim}
        height={dim}
        className={`shrink-0 select-none object-contain ${className}`}
      />
    );
  }

  if (variant === "stacked") {
    const widthPx = size === "sm" ? 64 : size === "lg" ? 96 : 80;
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <img
          src="/zhizhen-logo.png"
          alt={label || "职真 ZhiZhen"}
          width={widthPx}
          style={{ height: "auto" }}
          className="block object-contain dark:hidden"
        />
        <img
          src="/zhizhen-logo-dark.png"
          alt={label || "职真 ZhiZhen"}
          width={widthPx}
          style={{ height: "auto" }}
          className="hidden object-contain dark:block"
        />
      </div>
    );
  }

  const markPx = size === "sm" ? 24 : size === "lg" ? 36 : 30;
  const isOnBlue = tone === "on-blue";

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <span
        className={
          isOnBlue
            ? "inline-flex shrink-0 items-center justify-center rounded-[6px] bg-white p-[2px]"
            : "inline-flex shrink-0 items-center justify-center"
        }
      >
        <img
          src="/zhizhen-mark.png"
          alt=""
          aria-hidden="true"
          width={markPx}
          height={markPx}
          className="shrink-0 object-contain"
        />
      </span>
      <span
        className={
          isOnBlue
            ? "zp-brand"
            : "text-[16px] font-bold tracking-tight text-[#20293C] dark:text-[#F4F7FC]"
        }
      >
        {label || "职真 ZhiZhen"}
      </span>
      {subtitle && (
        <>
          <span
            className={`hidden h-4 w-px sm:inline-block ${
              isOnBlue ? "bg-white/30" : "bg-slate-200 dark:bg-slate-700"
            }`}
            aria-hidden="true"
          />
          <span
            className={`hidden text-[13px] font-medium sm:inline-block ${
              isOnBlue ? "text-white/85" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {subtitle}
          </span>
        </>
      )}
    </div>
  );
}
