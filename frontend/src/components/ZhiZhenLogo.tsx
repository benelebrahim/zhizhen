"use client";

import React from "react";

interface ZhiZhenLogoProps {
  /**
   * "horizontal": Shield mark + clean horizontal wordmark (ideal for 64px top navbars & report headers)
   * "stacked": Official full vertical lockup (Shield + 职真 + ZhiZhen) with transparent background
   * "mark": Shield emblem alone
   */
  variant?: "horizontal" | "stacked" | "mark";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

export default function ZhiZhenLogo({
  variant = "horizontal",
  size = "md",
  subtitle,
  className = "",
}: ZhiZhenLogoProps) {
  if (variant === "mark") {
    const dim = size === "sm" ? 28 : size === "lg" ? 44 : 34;
    return (
      <img
        src="/zhizhen-mark.png"
        alt="职真 ZhiZhen"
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
          alt="职真 ZhiZhen"
          width={widthPx}
          style={{ height: "auto" }}
          className="block object-contain dark:hidden"
        />
        <img
          src="/zhizhen-logo-dark.png"
          alt="职真 ZhiZhen"
          width={widthPx}
          style={{ height: "auto" }}
          className="hidden object-contain dark:block"
        />
      </div>
    );
  }

  const markPx = size === "sm" ? 30 : size === "lg" ? 40 : 34;

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img
        src="/zhizhen-mark.png"
        alt="职真 ZhiZhen"
        width={markPx}
        height={markPx}
        className="shrink-0 object-contain"
      />
      <div className="flex items-center gap-2.5">
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className="text-[18px] font-bold tracking-tight text-[#20293C] dark:text-[#F4F7FC]">
            职真
          </span>
          <span className="text-[13.5px] font-semibold tracking-tight text-[#475569] dark:text-[#94A3B8]">
            ZhiZhen
          </span>
        </div>

        {subtitle && (
          <>
            <span
              className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700"
              aria-hidden="true"
            />
            <span className="hidden text-[13.5px] font-medium text-slate-500 sm:inline-block dark:text-slate-400">
              {subtitle}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
