"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";

export type DeviceSetupStep = "picker" | "tv-download";

interface DeviceSetupOverlayProps {
  onSelectDesktop: () => void;
}

export default function DeviceSetupOverlay({
  onSelectDesktop,
}: DeviceSetupOverlayProps) {
  const [step, setStep] = useState<DeviceSetupStep>("picker");
  const [focusedCard, setFocusedCard] = useState<"tv" | "desktop">(() => {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) {
      return "desktop";
    }
    return "tv";
  });
  const tvButtonRef = useRef<HTMLButtonElement | null>(null);
  const desktopButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (step !== "picker") return;
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    if (!isPhone) {
      tvButtonRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (step === "tv-download") {
        if (e.key === "Escape") {
          e.preventDefault();
          setStep("picker");
        }
        return;
      }

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedCard("desktop");
        desktopButtonRef.current?.focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedCard("tv");
        tvButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        step === "picker"
          ? "What are you watching on?"
          : "Download ArvlFlix TV App"
      }
      className="fixed inset-0 z-[195] overflow-y-auto bg-[#050914] text-white"
    >
      {/* Ambient radial blue lighting matching the setup screen design */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 -top-24 h-[440px] w-[440px] rounded-full bg-[#1D4ED8]/25 blur-[130px]" />
        <div className="absolute -bottom-32 -right-24 h-[480px] w-[480px] rounded-full bg-[#2563EB]/20 blur-[140px]" />
      </div>

      {/* Top-left ArvlFlix brand */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-2 select-none">
          <Image
            src={logoMark}
            alt="ArvlFlix"
            width={28}
            height={28}
            priority
            className="h-7 w-7 object-contain"
          />
          <span className="font-[family-name:var(--font-poppins)] text-lg font-extrabold tracking-tight">
            <span className="text-white">Arvl</span>
            <span className="text-[#4F8BFF]">Flix</span>
          </span>
        </div>
      </div>

      {step === "picker" ? (
        <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-4xl flex-col items-center justify-center px-4 py-3 sm:px-6 sm:py-5">
          {/* Quick Setup pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F8BFF]" />
            <span>Quick Setup</span>
          </div>

          {/* Heading */}
          <h1 className="mt-3 text-center font-[family-name:var(--font-poppins)] text-[28px] font-extrabold leading-[1.15] tracking-tight text-white sm:mt-3.5 sm:text-4xl">
            What are you{" "}
            <br className="md:hidden" />
            <span className="text-[#4F8BFF]">watching</span> on?
          </h1>
          <p className="mt-2 max-w-[290px] text-center text-xs leading-relaxed text-slate-400 sm:max-w-none sm:text-sm">
            We&apos;ll set up ArvlFlix to fit your screen. You can change this
            anytime.
          </p>

          {/* Two device cards */}
          <div className="mt-4 grid w-full max-w-[380px] grid-cols-1 gap-3 sm:mt-7 md:max-w-3xl md:grid-cols-2 md:gap-5">
            {/* TV Card */}
            <button
              ref={tvButtonRef}
              type="button"
              onClick={() => setStep("tv-download")}
              onMouseEnter={() => setFocusedCard("tv")}
              onFocus={() => setFocusedCard("tv")}
              className={`group relative flex flex-col justify-between rounded-2xl p-4 text-left transition-all duration-200 focus:outline-none cursor-pointer sm:p-6 ${
                focusedCard === "tv"
                  ? "border-2 border-[#4F8BFF] bg-gradient-to-b from-[#0E1E46]/95 to-[#09122B]/95 shadow-[0_0_0_4px_rgba(79,139,255,0.16),0_20px_50px_rgba(15,40,110,0.45)]"
                  : "border border-white/15 bg-[#0B1121]/85 hover:border-[#4F8BFF]/60"
              }`}
            >
              {/* TV illustration */}
              <div className="flex items-center justify-center py-1 sm:py-3">
                <svg
                  className="h-20 w-full max-w-[180px] sm:h-28 sm:max-w-[210px]"
                  viewBox="0 0 260 150"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* TV outer bezel */}
                  <rect
                    x="18"
                    y="10"
                    width="224"
                    height="114"
                    rx="12"
                    fill="#0D1E4B"
                    stroke="#6B9EFF"
                    strokeWidth="3"
                  />
                  {/* Inner screen content */}
                  <rect
                    x="36"
                    y="28"
                    width="74"
                    height="8"
                    rx="4"
                    fill="#FFFFFF"
                  />
                  <rect
                    x="36"
                    y="43"
                    width="48"
                    height="5"
                    rx="2.5"
                    fill="#64748B"
                  />
                  <rect
                    x="36"
                    y="56"
                    width="38"
                    height="12"
                    rx="6"
                    fill="#4F8BFF"
                  />
                  {/* 4 poster cards */}
                  <rect
                    x="36"
                    y="78"
                    width="42"
                    height="32"
                    rx="5"
                    fill="#3B7BFF"
                  />
                  <rect
                    x="84"
                    y="78"
                    width="42"
                    height="32"
                    rx="5"
                    fill="#6B9EFF"
                  />
                  <rect
                    x="132"
                    y="78"
                    width="42"
                    height="32"
                    rx="5"
                    fill="#93B8FF"
                  />
                  <rect
                    x="180"
                    y="78"
                    width="42"
                    height="32"
                    rx="5"
                    fill="#264794"
                  />
                  {/* TV stand neck + base */}
                  <rect x="116" y="124" width="28" height="8" fill="#6B9EFF" />
                  <rect
                    x="86"
                    y="132"
                    width="88"
                    height="5"
                    rx="2.5"
                    fill="#6B9EFF"
                  />
                </svg>
              </div>

              <div className="mt-1.5 sm:mt-2">
                <div className="flex items-center gap-2">
                  <span className="font-[family-name:var(--font-poppins)] text-xl font-bold text-white">
                    TV
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                      focusedCard === "tv"
                        ? "bg-[#3B7BFF] text-white"
                        : "bg-[#1B2B54] text-[#9CB8F8]"
                    }`}
                  >
                    TV Mode
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                  <span className="md:hidden">
                    Big posters and simple rows made for a remote.
                  </span>
                  <span className="hidden md:inline">
                    Big posters, simple rows and full remote-control navigation.
                    No mouse needed.
                  </span>
                </p>
                <div className="mt-2 text-xs font-semibold text-white md:hidden">
                  Tap to select
                </div>
                <div className="mt-3.5 hidden items-center gap-2 text-[11px] font-medium text-slate-200 md:flex">
                  <span className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    OK
                  </span>
                  <span>Press to select</span>
                </div>
              </div>
            </button>

            {/* Phone, Laptop or Desktop Card */}
            <button
              ref={desktopButtonRef}
              type="button"
              onClick={onSelectDesktop}
              onMouseEnter={() => setFocusedCard("desktop")}
              onFocus={() => setFocusedCard("desktop")}
              className={`group relative flex flex-col justify-between rounded-2xl p-4 text-left transition-all duration-200 focus:outline-none cursor-pointer sm:p-6 ${
                focusedCard === "desktop"
                  ? "border-2 border-[#4F8BFF] bg-gradient-to-b from-[#0E1E46]/95 to-[#09122B]/95 shadow-[0_0_0_4px_rgba(79,139,255,0.16),0_20px_50px_rgba(15,40,110,0.45)]"
                  : "border border-white/15 bg-[#0B1121]/85 hover:border-[#4F8BFF]/60"
              }`}
            >
              {/* Laptop + Phone illustration */}
              <div className="flex items-center justify-center py-1 sm:py-3">
                <svg
                  className="h-20 w-full max-w-[180px] sm:h-28 sm:max-w-[210px]"
                  viewBox="0 0 260 150"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Laptop screen */}
                  <rect
                    x="32"
                    y="14"
                    width="162"
                    height="100"
                    rx="10"
                    fill="#10204A"
                    stroke="#7E93BA"
                    strokeWidth="2.5"
                  />
                  {/* Laptop content */}
                  <rect
                    x="46"
                    y="30"
                    width="54"
                    height="7"
                    rx="3.5"
                    fill="#FFFFFF"
                  />
                  <rect
                    x="46"
                    y="43"
                    width="34"
                    height="10"
                    rx="5"
                    fill="#4F8BFF"
                  />
                  <rect
                    x="46"
                    y="62"
                    width="30"
                    height="38"
                    rx="4"
                    fill="#3B7BFF"
                  />
                  <rect
                    x="82"
                    y="62"
                    width="30"
                    height="38"
                    rx="4"
                    fill="#6B9EFF"
                  />
                  <rect
                    x="118"
                    y="62"
                    width="30"
                    height="38"
                    rx="4"
                    fill="#93B8FF"
                  />
                  {/* Laptop base */}
                  <path
                    d="M16 116H172C175 116 177 118 177 121V122H11V121C11 118 13 116 16 116Z"
                    fill="#7E93BA"
                  />
                  {/* Overlapping Phone */}
                  <rect
                    x="156"
                    y="38"
                    width="68"
                    height="96"
                    rx="12"
                    fill="#0A142D"
                    stroke="#7E93BA"
                    strokeWidth="2.5"
                  />
                  {/* Phone speaker pill */}
                  <rect
                    x="180"
                    y="45"
                    width="20"
                    height="3"
                    rx="1.5"
                    fill="#64748B"
                  />
                  {/* Phone content */}
                  <rect
                    x="167"
                    y="57"
                    width="32"
                    height="6"
                    rx="3"
                    fill="#FFFFFF"
                  />
                  <rect
                    x="167"
                    y="70"
                    width="20"
                    height="24"
                    rx="3"
                    fill="#3B7BFF"
                  />
                  <rect
                    x="192"
                    y="70"
                    width="20"
                    height="24"
                    rx="3"
                    fill="#4F8BFF"
                  />
                  <rect
                    x="167"
                    y="100"
                    width="45"
                    height="16"
                    rx="3"
                    fill="#93B8FF"
                  />
                  {/* Phone home indicator */}
                  <rect
                    x="180"
                    y="124"
                    width="20"
                    height="3"
                    rx="1.5"
                    fill="#64748B"
                  />
                </svg>
              </div>

              <div className="mt-1.5 sm:mt-2">
                <div className="font-[family-name:var(--font-poppins)] text-xl font-bold text-white">
                  Phone, Laptop or Desktop
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                  <span className="md:hidden">
                    Full site with search, downloads and player controls.
                  </span>
                  <span className="hidden md:inline">
                    The full ArvlFlix site with search, downloads and all player
                    controls.
                  </span>
                </p>
                <div className="mt-2 text-xs font-semibold text-white md:hidden">
                  Tap to select
                </div>
                <div className="mt-3.5 hidden items-center gap-2 text-[11px] font-medium text-slate-300 md:flex">
                  <svg
                    className="h-3.5 w-3.5 text-slate-300"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
                    <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
                    <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
                    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
                  </svg>
                  <span>Tap or click to select</span>
                </div>
              </div>
            </button>
          </div>

          <p className="mt-3.5 text-center text-[11px] leading-relaxed text-slate-400 sm:mt-7 sm:text-xs">
            <span className="md:hidden">
              Not sure? Pick Phone, Laptop or Desktop.
              <br />
              You can switch to TV Mode anytime.
            </span>
            <span className="hidden md:inline">
              Not sure? Pick Phone, Laptop or Desktop. You can switch to TV Mode
              anytime from the top bar.
            </span>
          </p>
        </div>
      ) : (
        /* TV APK Download Window */
        <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-5xl flex-col justify-center px-4 py-5 sm:px-8">
          <div className="mb-4">
            <button
              type="button"
              onClick={() => setStep("picker")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1] hover:text-white cursor-pointer"
            >
              <span aria-hidden="true">&larr;</span>
              <span>Back to device selection</span>
            </button>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#090F21]/95 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-md">
            <div className="grid grid-cols-1 divide-y divide-white/[0.08] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              {/* Left column: Hero, CTA, specs, and TV URL */}
              <div className="relative p-6 sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[#2F6BFF]/20 blur-[80px]"
                />

                <div className="relative z-10">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F8BFF] to-[#2563EB] shadow-[0_0_28px_rgba(47,107,255,0.55)]">
                      <Image
                        src={logoMark}
                        alt="ArvlFlix"
                        width={28}
                        height={28}
                        priority
                        className="size-7 object-contain brightness-0 invert"
                      />
                    </div>
                    <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-300">
                      Android TV &middot; Google TV &middot; Fire TV
                    </span>
                  </div>

                  <h1 className="mt-5 font-[family-name:var(--font-poppins)] text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl">
                    Download{" "}
                    <span className="text-[#4F8BFF]">ArvlFlix</span> TV App
                  </h1>

                  <p className="mt-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    Watch movies, series, anime and live sports in fullscreen on
                    your TV, with remote navigation and built-in popup and ad
                    blocking.
                  </p>

                  <div className="mt-5">
                    <a
                      href="/downloads/ArvlFlix-TV.apk?v=1.1"
                      download="ArvlFlix-TV-v1.1.apk"
                      className="inline-flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#4F8BFF] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_28px_rgba(47,107,255,0.45)] transition hover:brightness-110 sm:text-sm"
                    >
                      <svg
                        className="size-4 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 3v12" />
                        <path d="m7 10 5 5 5-5" />
                        <path d="M5 21h14" />
                      </svg>
                      <span>Download ArvlFlix-TV.apk</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white">
                        3.4 MB
                      </span>
                    </a>
                  </div>

                  {/* 3 info tiles */}
                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Version
                      </div>
                      <div className="mt-1 text-xs font-bold text-white sm:text-sm">
                        v1.1
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Requires
                      </div>
                      <div className="mt-1 text-xs font-bold text-white sm:text-sm">
                        Android 6.0+
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Also on
                      </div>
                      <div className="mt-1 text-xs font-bold leading-snug text-white sm:text-sm">
                        Android phones
                      </div>
                    </div>
                  </div>

                  {/* Dashed TV URL bar */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#4F8BFF]/35 bg-[#0F1B38]/60 px-3.5 py-2.5 text-xs">
                    <svg
                      className="size-3.5 shrink-0 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <span className="text-slate-400">Type this on your TV:</span>
                    <span className="font-semibold text-[#7BA8FF]">
                      arvlflix.vercel.app/tv-app
                    </span>
                  </div>
                </div>
              </div>

              {/* Right column: Numbered timeline install steps */}
              <div className="p-6 sm:p-8">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8AB4FF]">
                  How to install on your TV
                </h2>

                <ol className="relative mt-5 space-y-3.5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-6 left-4 top-6 w-px bg-[#3B7BFF]/35"
                  />

                  <li className="relative flex items-start gap-3.5">
                    <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#3B7BFF] text-xs font-bold text-white shadow-[0_0_18px_rgba(59,123,255,0.65)]">
                      1
                    </span>
                    <div className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                      <div className="text-sm font-bold text-white">
                        Open Downloader
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Open the{" "}
                        <strong className="text-white">Downloader</strong> app
                        (or any browser) on your Android TV or Google TV and go
                        to{" "}
                        <strong className="text-[#7BA8FF]">
                          arvlflix.vercel.app/tv-app
                        </strong>
                        .
                      </p>
                    </div>
                  </li>

                  <li className="relative flex items-start gap-3.5">
                    <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#3B7BFF] text-xs font-bold text-white shadow-[0_0_18px_rgba(59,123,255,0.65)]">
                      2
                    </span>
                    <div className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                      <div className="text-sm font-bold text-white">
                        Get the APK
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Click{" "}
                        <strong className="text-white">
                          Download ArvlFlix-TV.apk
                        </strong>
                        , or send the file from your phone using{" "}
                        <strong className="text-white">Send Files to TV</strong>
                        .
                      </p>
                    </div>
                  </li>

                  <li className="relative flex items-start gap-3.5">
                    <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#3B7BFF] text-xs font-bold text-white shadow-[0_0_18px_rgba(59,123,255,0.65)]">
                      3
                    </span>
                    <div className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                      <div className="text-sm font-bold text-white">
                        Install and watch
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Open the downloaded APK, allow{" "}
                        <strong className="text-white">
                          Install unknown apps
                        </strong>{" "}
                        if prompted, then tap{" "}
                        <strong className="text-white">Install</strong>.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
