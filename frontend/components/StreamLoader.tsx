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
  const card = (
    <div className="pointer-events-auto flex flex-col items-center gap-4 rounded-2xl bg-[#0B0F1E]/88 backdrop-blur-xl border border-[#2F6BFF]/30 px-7 py-6 max-w-md shadow-[0_20px_60px_rgba(0,0,0,0.75),0_0_40px_rgba(47,107,255,0.2)]">
      {/* Branded Orbital Logo Loader */}
      <div className="relative h-20 w-20 flex items-center justify-center">
        {/* Breathing ambient blue aura */}
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-full bg-[#2F6BFF]/30 blur-xl animate-arvl-glow"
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
            strokeWidth="3"
          />
          <circle
            cx="40"
            cy="40"
            r="35"
            stroke="url(#arvlLoaderOuter)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="135 85"
          />
        </svg>

        {/* Inner counter-rotating subtle accent ring */}
        <svg
          className="absolute inset-2 h-16 w-16 animate-arvl-orbit-reverse"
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
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="36 134"
          />
        </svg>

        {/* Center ArvlFlix brand mark */}
        <div className="relative z-10 h-10 w-10 rounded-xl bg-[#10162B]/90 border border-white/10 flex items-center justify-center shadow-[0_0_20px_rgba(47,107,255,0.35)]">
          <Image
            src={logoMark}
            alt="ArvlFlix"
            width={24}
            height={24}
            className="h-6 w-6 object-contain"
          />
        </div>
      </div>

      {/* Animated cinema equalizer bars + status text */}
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex items-end gap-[3px] h-3.5"
          >
            <span
              className="w-[3px] h-full rounded-full bg-[#60A5FA] animate-arvl-bar"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="w-[3px] h-full rounded-full bg-[#2F6BFF] animate-arvl-bar"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="w-[3px] h-full rounded-full bg-[#60A5FA] animate-arvl-bar"
              style={{ animationDelay: "300ms" }}
            />
            <span
              className="w-[3px] h-full rounded-full bg-[#2F6BFF] animate-arvl-bar"
              style={{ animationDelay: "450ms" }}
            />
          </span>
          <p className="text-sm sm:text-base font-semibold text-white">
            {label}
          </p>
        </div>

        {sublabel && (
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            {sublabel}
          </p>
        )}
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
        >
          Cancel
        </button>
      )}
    </div>
  );

  if (overlay) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-14 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 transition-opacity duration-300">
        {card}
      </div>
    );
  }

  return card;
}
