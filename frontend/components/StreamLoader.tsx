"use client";

import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";

interface StreamLoaderProps {
  label?: string;
  sublabel?: string;
  onCancel?: () => void;
  /** When true, layers over the video player while keeping bottom controls accessible */
  overlay?: boolean;
}

export default function StreamLoader({
  label = "Buffering stream...",
  sublabel,
  onCancel,
  overlay = false,
}: StreamLoaderProps) {
  if (overlay) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-14 z-20 flex items-center justify-center bg-black/25 p-3 transition-opacity duration-300">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#0B0F1E]/85 backdrop-blur-md border-[1.7px] border-[var(--arvl-outline-color)] px-3.5 py-2 max-w-[90%] shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
          {/* Compact orbital spinner */}
          <div className="relative h-6 w-6 shrink-0 flex items-center justify-center">
            <svg
              className="absolute inset-0 h-full w-full animate-arvl-orbit"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="16"
                cy="16"
                r="13"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="2.5"
              />
              <circle
                cx="16"
                cy="16"
                r="13"
                stroke="#4F8BFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="48 34"
              />
            </svg>
            <Image
              src={logoMark}
              alt="ArvlFlix"
              width={12}
              height={12}
              className="h-3 w-3 object-contain"
            />
          </div>

          <div className="min-w-0 text-left leading-tight">
            <p className="truncate text-xs font-semibold text-white">
              {label}
            </p>
            {sublabel && (
              <p className="truncate text-[10px] text-slate-300/85 tabular-nums">
                {sublabel}
              </p>
            )}
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="ml-1 shrink-0 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2 sm:gap-3.5 rounded-[var(--arvl-radius-lg)] bg-[#0B0F1E]/88 backdrop-blur-xl border-[1.7px] border-[var(--arvl-outline-color)] px-3.5 py-2.5 sm:px-6 sm:py-5 max-w-[240px] sm:max-w-sm shadow-[0_14px_40px_rgba(0,0,0,0.7)]">
      {/* Branded Orbital Logo Loader */}
      <div className="relative h-9 w-9 sm:h-14 sm:w-14 flex items-center justify-center">
        {/* Breathing ambient blue aura */}
        <div
          aria-hidden="true"
          className="absolute inset-0.5 sm:inset-1 rounded-full bg-[#2F6BFF]/30 blur-lg sm:blur-xl animate-arvl-glow"
        />

        {/* Outer rotating gradient arc */}
        <svg
          className="absolute inset-0 h-full w-full animate-arvl-orbit"
          viewBox="0 0 80 80"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="arvlLoaderOuter"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="55%" stopColor="#2F6BFF" />
              <stop offset="100%" stopColor="#2F6BFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="40"
            cy="40"
            r="35"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="3.5"
          />
          <circle
            cx="40"
            cy="40"
            r="35"
            stroke="url(#arvlLoaderOuter)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="135 85"
          />
        </svg>

        {/* Inner counter-rotating subtle accent ring */}
        <svg
          className="absolute inset-1 sm:inset-1.5 h-7 w-7 sm:h-11 sm:w-11 animate-arvl-orbit-reverse"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="27"
            stroke="#60A5FA"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="36 134"
          />
        </svg>

        {/* Center ArvlFlix brand mark */}
        <div className="relative z-10 h-5 w-5 sm:h-8 sm:w-8 rounded-md sm:rounded-lg bg-[#10162B]/90 border border-white/10 flex items-center justify-center shadow-[0_0_16px_rgba(47,107,255,0.35)]">
          <Image
            src={logoMark}
            alt="ArvlFlix"
            width={18}
            height={18}
            className="h-3 w-3 sm:h-4 sm:w-4 object-contain"
          />
        </div>
      </div>

      {/* Animated cinema equalizer bars + status text */}
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span
            aria-hidden="true"
            className="inline-flex items-end gap-[2px] sm:gap-[3px] h-2.5 sm:h-3"
          >
            <span
              className="w-[2px] sm:w-[3px] h-full rounded-full bg-[#60A5FA] animate-arvl-bar"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="w-[2px] sm:w-[3px] h-full rounded-full bg-[#2F6BFF] animate-arvl-bar"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="w-[2px] sm:w-[3px] h-full rounded-full bg-[#60A5FA] animate-arvl-bar"
              style={{ animationDelay: "300ms" }}
            />
            <span
              className="w-[2px] sm:w-[3px] h-full rounded-full bg-[#2F6BFF] animate-arvl-bar"
              style={{ animationDelay: "450ms" }}
            />
          </span>
          <p className="text-[11px] sm:text-sm font-semibold text-white leading-tight">
            {label}
          </p>
        </div>

        {sublabel && (
          <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 tabular-nums">
            {sublabel}
          </p>
        )}
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-[var(--arvl-radius-sm)] bg-white/10 hover:bg-white/20 border-[1.7px] border-[var(--arvl-outline-color)] text-[11px] sm:text-xs font-semibold text-white transition cursor-pointer"
        >
          Cancel
        </button>
      )}
    </div>
  );
}
