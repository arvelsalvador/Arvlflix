"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import WatchTutorialDownloadTab, {
  PC_DOWNLOAD_STEP_COUNT,
  PHONE_DOWNLOAD_STEP_COUNT,
  type DownloadDevice,
} from "@/components/WatchTutorialDownloadTab";

export type TutorialVariant = "movie" | "series" | "anime";
type TutorialLang = "en" | "tl";

const LANG_STORAGE_KEY = "arvlflix_tutorial_lang";

interface WatchTutorialButtonProps {
  variant?: TutorialVariant;
  className?: string;
}

const MULTI_SERVERS_PREVIEW: Record<TutorialVariant, readonly string[]> = {
  movie: [
    "BingeAPI",
    "VidFast",
    "CineSrc",
    "EmbedWave",
    "VidRock",
    "VixSrc",
    "Vidora",
    "MappleTV",
  ],
  series: [
    "BingeAPI",
    "VidFast",
    "CineSrc",
    "EmbedWave",
    "VidRock",
    "VixSrc",
    "Vidora",
    "MappleTV",
  ],
  anime: [
    "VidNest",
    "VidRock",
    "VidSrc Su",
    "Vidora",
    "VidSrc CC",
    "VidNest Dub",
  ],
};

const DIRECT_SERVERS_PREVIEW: Record<TutorialVariant, readonly string[]> = {
  movie: ["VidLink", "VidSrc V2", "VidSrc V1", "VidCore"],
  series: ["VidLink", "VidSrc V2", "VidSrc V1", "VidCore"],
  anime: ["VidLink", "VidLink Dub", "VidSrc ICU", "AutoEmbed"],
};

const COPY: Record<
  TutorialLang,
  {
    trigger: string;
    title: string;
    subtitle: string;
    tabs: readonly [string, string, string, string];
    skip: string;
    back: string;
    next: string;
    done: string;
    // Tab 1
    serverIconLabel: string;
    cloudIconLabel: string;
    databaseIconLabel: string;
    controlsCaption: string;
    controlsSteps: {
      resolutionTitle: string;
      resolutionBody: string;
      subtitlesTitle: string;
      subtitlesBody: string;
      serversTitle: string;
      serversBody: string;
      settingsTitle: string;
      settingsBody: string;
    };
    // Tab 2
    switchCaption: string;
    switchSteps: readonly { n: number; title: string; body: string }[];
    tipLabel: string;
    switchTip: string;
    // Tab 3
    multiServerDesc: string;
    directDesc: string;
  }
> = {
  en: {
    trigger: "Tutorial",
    title: "How to use ArvlFlix",
    subtitle: "A quick guide for movies, series and anime, shown on the real site.",
    tabs: ["Player controls", "Switch server", "Server types", "Download"],
    skip: "Skip",
    back: "Back",
    next: "Next",
    done: "Got it",
    serverIconLabel: "Server icon",
    cloudIconLabel: "Cloud icon",
    databaseIconLabel: "Database icon",
    controlsCaption:
      "Different servers use different buttons. The server button is usually a cloud or a database icon.",
    controlsSteps: {
      resolutionTitle: "Resolution",
      resolutionBody:
        "This icon is for resolution — choose the picture quality (HD) you want to watch in.",
      subtitlesTitle: "Subtitles",
      subtitlesBody:
        "This icon is for subtitles — pick the subtitle language you need.",
      serversTitle: "Servers",
      serversBody:
        "Not working, laggy, not clear or just not good? Tap this icon to open the server list and pick another one (usually a server, cloud, or database icon).",
      settingsTitle: "Settings",
      settingsBody:
        "This icon is for player settings — adjust playback speed and player options.",
    },
    switchCaption: "Top right of the video player",
    switchSteps: [
      {
        n: 1,
        title: "Tap Switch Server",
        body: "Not happy with the current servers? This button is at the top right of the player.",
      },
      {
        n: 2,
        title: "Choose from many servers",
        body: "A list of many more servers opens. Pick any one to try it.",
      },
      {
        n: 3,
        title: "Each one has more inside",
        body: "Every multi-server has its own servers inside, so you can keep trying until one plays well.",
      },
    ],
    tipLabel: "Tip:",
    switchTip:
      "Switch Server is for changing the whole source. The server icon in the controls is for changing servers inside the current one.",
    multiServerDesc:
      "Has several server options inside. If one lags, try another option from the same name.",
    directDesc:
      "One server only. There are no server options inside it.",
  },
  tl: {
    trigger: "Tutorial",
    title: "Paano gamitin ang ArvlFlix",
    subtitle:
      "Mabilis na gabay para sa movies, series, at anime — ipinapakita sa mismong player.",
    tabs: [
      "Controls ng Player",
      "Palit ng Server",
      "Uri ng Server",
      "Download",
    ],
    skip: "Laktawan",
    back: "Bumalik",
    next: "Susunod",
    done: "Naintindihan",
    serverIconLabel: "Icon ng Server",
    cloudIconLabel: "Icon ng Cloud",
    databaseIconLabel: "Icon ng Database",
    controlsCaption:
      "Iba-iba ang button ng bawat server. Kadalasan ay icon ng cloud o database ang pindutan ng server.",
    controlsSteps: {
      resolutionTitle: "Resolution (Linaw)",
      resolutionBody:
        "Ang icon na ito ay para sa resolution — piliin ang linaw ng video (HD) na gusto mong panoorin.",
      subtitlesTitle: "Subtitles",
      subtitlesBody:
        "Ang icon na ito ay para sa subtitles — piliin ang wikang kailangan mo.",
      serversTitle: "Mga Server",
      serversBody:
        "Ayaw mag-play, laggy, malabo, o hindi maganda? Pindutin ang icon na ito para pumili ng ibang server (kadalasan ay icon ng server, cloud, o database).",
      settingsTitle: "Settings",
      settingsBody:
        "Ang icon na ito ay para sa player settings — ayusin ang bilis at iba pang option ng video.",
    },
    switchCaption: "Sa kanang itaas ng video player",
    switchSteps: [
      {
        n: 1,
        title: "Pindutin ang Switch Server",
        body: "Hindi okay ang kasalukuyang server? Makikita ang button na ito sa kanang itaas ng player.",
      },
      {
        n: 2,
        title: "Pumili sa maraming server",
        body: "Magbubukas ang listahan ng iba pang server. Pumili ng kahit alin para subukan.",
      },
      {
        n: 3,
        title: "May iba pang server sa loob",
        body: "Maraming server ang may sariling pagpipilian sa loob, kaya pwede kang magpalit hanggang makahanap ng smooth.",
      },
    ],
    tipLabel: "Tip:",
    switchTip:
      "Ang Switch Server ay pang-palit ng buong source. Ang server icon sa controls ay pang-palit ng server sa loob ng kasalukuyang player.",
    multiServerDesc:
      "May ilang server sa loob. Kapag nag-lag ang isa, pumili lang ng ibang server sa loob nito.",
    directDesc:
      "Isang server lang. Walang ibang pagpipilian ng server sa loob nito.",
  },
};

const TAB_IDS = ["controls", "switch", "types", "download"] as const;

export default function WatchTutorialButton({
  variant = "movie",
  className = "",
}: WatchTutorialButtonProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [downloadDevice, setDownloadDevice] = useState<DownloadDevice>(() => {
    if (typeof window === "undefined") return "pc";
    return window.matchMedia?.("(max-width: 767px)").matches ? "phone" : "pc";
  });
  const [downloadSubStep, setDownloadSubStep] = useState(0);
  const [lang, setLang] = useState<TutorialLang>(() => {
    if (typeof window === "undefined") return "en";
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === "tl" ? "tl" : "en";
    } catch {
      return "en";
    }
  });

  const handleSetLang = (next: TutorialLang) => {
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const handleOpen = () => {
    setStep(0);
    setDownloadSubStep(0);
    setOpen(true);
    try {
      window.history.pushState(
        { ...(window.history.state ?? {}), watchTutorialModal: true },
        ""
      );
    } catch {
      // ignore history errors
    }
  };

  const handleClose = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.history.state?.watchTutorialModal
    ) {
      window.history.back();
      return;
    }
    setOpen(false);
  }, []);

  const maxDownloadSubStep =
    (downloadDevice === "pc"
      ? PC_DOWNLOAD_STEP_COUNT
      : PHONE_DOWNLOAD_STEP_COUNT) - 1;

  const handleNext = useCallback(() => {
    if (step < TAB_IDS.length - 1) {
      setStep((prev) => prev + 1);
      return;
    }
    if (downloadSubStep < maxDownloadSubStep) {
      setDownloadSubStep((prev) => prev + 1);
      return;
    }
    handleClose();
  }, [step, downloadSubStep, maxDownloadSubStep, handleClose]);

  const handleBack = useCallback(() => {
    if (step === TAB_IDS.length - 1 && downloadSubStep > 0) {
      setDownloadSubStep((prev) => prev - 1);
      return;
    }
    if (step > 0) {
      setStep((prev) => prev - 1);
      return;
    }
    handleClose();
  }, [step, downloadSubStep, handleClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handleBack();
      }
    };
    const onPopState = () => {
      if (!window.history.state?.watchTutorialModal) {
        setOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, [open, handleClose, handleNext, handleBack]);

  const t = COPY[lang];
  const multiPreview = MULTI_SERVERS_PREVIEW[variant];
  const directPreview = DIRECT_SERVERS_PREVIEW[variant];
  const isFirst = step === 0;
  const isLast =
    step === TAB_IDS.length - 1 && downloadSubStep >= maxDownloadSubStep;

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="How to use ArvlFlix tutorial"
        aria-label="Open ArvlFlix tutorial"
        className={`group relative inline-flex items-center gap-1.5 border border-[#60A5FA]/80 bg-gradient-to-r from-[#2563EB]/35 via-[#2F6BFF]/30 to-[#38BDF8]/25 hover:from-[#2563EB]/55 hover:to-[#38BDF8]/40 text-white shadow-[0_0_20px_rgba(47,107,255,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] hover:shadow-[0_0_28px_rgba(79,139,255,0.85)] ring-1 ring-[#60A5FA]/40 transition-all duration-200 cursor-pointer ${className}`}
      >
        <span className="relative flex size-2 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#60A5FA] opacity-85" />
          <span className="relative inline-flex size-2 rounded-full bg-[#93C5FD] shadow-[0_0_8px_#60A5FA]" />
        </span>
        <svg
          className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#93C5FD]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
        <span>{t.trigger}</span>
        <span className="ml-0.5 rounded-full bg-[#2F6BFF] px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-white shadow-[0_0_12px_rgba(47,107,255,0.85)] animate-pulse">
          {lang === "tl" ? "Pindutin" : "Click me"}
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="arvlflix-tutorial-title"
            onClick={handleClose}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="my-auto w-full max-w-[820px] max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl sm:rounded-3xl border border-[#2B3D70]/75 bg-[#0B1228] text-white shadow-[0_28px_90px_rgba(0,0,0,0.85)]"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 sm:px-7 sm:pt-6 sm:pb-4">
                <div className="min-w-0">
                  <h2
                    id="arvlflix-tutorial-title"
                    className="font-[family-name:var(--font-poppins)] text-lg sm:text-2xl font-bold tracking-tight text-white"
                  >
                    {t.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-400">
                    {t.subtitle}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {/* Language Toggle (EN / Tagalog) */}
                  <div
                    role="group"
                    aria-label="Tutorial language"
                    className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => handleSetLang("en")}
                      aria-pressed={lang === "en"}
                      className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                        lang === "en"
                          ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.45)]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetLang("tl")}
                      aria-pressed={lang === "tl"}
                      className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                        lang === "tl"
                          ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.45)]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      Tagalog
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close tutorial"
                    className="shrink-0 flex size-8 sm:size-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.12] hover:text-white cursor-pointer"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Filter / Page Tabs */}
              <div className="px-5 pb-4 sm:px-7 sm:pb-5">
                <div
                  role="tablist"
                  aria-label="Tutorial sections"
                  className="flex flex-wrap items-center gap-2"
                >
                  {TAB_IDS.map((tabId, idx) => {
                    const active = idx === step;
                    return (
                      <button
                        key={tabId}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStep(idx)}
                        className={`rounded-full px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-[13px] font-semibold transition cursor-pointer ${
                          active
                            ? "bg-[#2F6BFF] text-white shadow-[0_0_22px_rgba(47,107,255,0.5)]"
                            : "border border-white/12 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        {t.tabs[idx]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-5 pb-5 sm:px-7 sm:pb-6">
                {step === 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                    {/* Left Visual Card */}
                    <div className="md:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0E1733]/75 p-3.5 sm:p-4 space-y-3">
                      {/* Mini Player Preview */}
                      <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-br from-[#071a14] via-[#0b331b] to-[#06101d] p-3 sm:p-3.5">
                        <div className="space-y-0.5 pb-4">
                          <p className="font-[family-name:var(--font-poppins)] text-lg sm:text-2xl font-black tracking-wide text-white/75 leading-none">
                            THE ODYSSEY
                          </p>
                          <p className="text-[10px] italic text-slate-300/80">
                            Defy the gods.
                          </p>
                          <p className="text-[9px] text-amber-300/90 font-medium">
                            ★ 8.0 <span className="text-slate-400">· 2026 · 2h 53m</span>
                          </p>
                        </div>

                        {/* Scrubber */}
                        <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
                          <div className="h-full w-1/4 rounded-full bg-white/60" />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[8.5px] font-mono text-slate-400">
                          <span>0:00</span>
                          <span>2:52:35</span>
                        </div>

                        {/* Bottom Controls Bar */}
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-white/85">
                            <span className="inline-flex size-5 items-center justify-center rounded-full bg-white text-black">
                              <svg className="size-2.5 fill-current ml-0.5" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            </span>
                            <span className="text-[9px] font-semibold text-white/75">10</span>
                            <span className="text-[9px] font-semibold text-white/75">10</span>
                            <svg className="size-3 text-white/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            </svg>
                          </div>

                          {/* Highlighted right-side icons */}
                          <div className="flex items-center gap-1.5 rounded-lg border border-[#4F8BFF]/80 bg-black/50 px-2 py-1 shadow-[0_0_14px_rgba(79,139,255,0.45)]">
                            <span className="rounded bg-white px-1 text-[8px] font-black text-black">
                              HD
                            </span>
                            <svg className="size-3 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="2" y="4" width="20" height="16" rx="2" />
                              <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
                            </svg>
                            <svg className="size-3 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="2" y="3" width="20" height="7" rx="2" />
                              <rect x="2" y="14" width="20" height="7" rx="2" />
                            </svg>
                            <svg className="size-3 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="3" />
                              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                            </svg>
                            <svg className="size-3 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                            </svg>
                          </div>
                        </div>
                      </div>

                      {/* Zoomed-in numbered icon strip */}
                      <div className="grid grid-cols-5 items-center gap-2 rounded-xl bg-black/90 px-2.5 py-3 border border-white/[0.06]">
                        {/* 1: HD */}
                        <div className="relative flex items-center justify-center rounded-lg border-2 border-[#4F8BFF] bg-[#0B1228] py-2 shadow-[0_0_16px_rgba(79,139,255,0.45)]">
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex size-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B1228]">
                            1
                          </span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-black text-black">
                            HD
                          </span>
                        </div>

                        {/* 2: Subtitles */}
                        <div className="relative flex items-center justify-center rounded-lg border-2 border-[#4F8BFF] bg-[#0B1228] py-2 shadow-[0_0_16px_rgba(79,139,255,0.45)]">
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex size-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B1228]">
                            2
                          </span>
                          <svg className="size-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="4" width="20" height="16" rx="2" />
                            <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
                          </svg>
                        </div>

                        {/* 3: Servers (green highlight) */}
                        <div className="relative flex items-center justify-center rounded-lg border-2 border-emerald-400 bg-emerald-950/40 py-2 shadow-[0_0_18px_rgba(52,211,153,0.45)]">
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex size-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B1228]">
                            3
                          </span>
                          <svg className="size-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="3" width="20" height="7" rx="2" />
                            <rect x="2" y="14" width="20" height="7" rx="2" />
                            <line x1="6" y1="6.5" x2="6.01" y2="6.5" />
                            <line x1="6" y1="17.5" x2="6.01" y2="17.5" />
                          </svg>
                        </div>

                        {/* 4: Settings */}
                        <div className="relative flex items-center justify-center rounded-lg border-2 border-[#4F8BFF] bg-[#0B1228] py-2 shadow-[0_0_16px_rgba(79,139,255,0.45)]">
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex size-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B1228]">
                            4
                          </span>
                          <svg className="size-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                          </svg>
                        </div>

                        {/* Fullscreen */}
                        <div className="flex items-center justify-center py-2 text-white/85">
                          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                          </svg>
                        </div>
                      </div>

                      {/* 3 Server icon variants */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-[#1A2952] text-[#8AB4FF]">
                            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="2" y="3" width="20" height="7" rx="2" />
                              <rect x="2" y="14" width="20" height="7" rx="2" />
                            </svg>
                          </span>
                          <span className="text-[11px] font-medium text-slate-300">
                            {t.serverIconLabel}
                          </span>
                        </div>
                        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-[#1A2952] text-[#8AB4FF]">
                            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                            </svg>
                          </span>
                          <span className="text-[11px] font-medium text-slate-300">
                            {t.cloudIconLabel}
                          </span>
                        </div>
                        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 text-center">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-[#1A2952] text-[#8AB4FF]">
                            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <ellipse cx="12" cy="5" rx="9" ry="3" />
                              <path d="M3 5v14a9 3 0 0 0 18 0V5" />
                              <path d="M3 12a9 3 0 0 0 18 0" />
                            </svg>
                          </span>
                          <span className="text-[11px] font-medium text-slate-300">
                            {t.databaseIconLabel}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] leading-relaxed text-slate-400">
                        {t.controlsCaption}
                      </p>
                    </div>

                    {/* Right Numbered Steps with inline icons */}
                    <ol className="md:col-span-5 space-y-4 pt-1">
                      {/* 1: Resolution */}
                      <li className="flex items-start gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[#4F8BFF]/40 bg-[#182754] text-xs font-bold text-[#8AB4FF]">
                          1
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-white leading-tight">
                              {t.controlsSteps.resolutionTitle}
                            </p>
                            <span
                              aria-hidden="true"
                              className="inline-flex items-center justify-center rounded border border-[#4F8BFF]/55 bg-[#122047] px-1.5 py-0.5 text-[9.5px] font-black text-white"
                            >
                              HD
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {t.controlsSteps.resolutionBody}
                          </p>
                        </div>
                      </li>

                      {/* 2: Subtitles */}
                      <li className="flex items-start gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[#4F8BFF]/40 bg-[#182754] text-xs font-bold text-[#8AB4FF]">
                          2
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-white leading-tight">
                              {t.controlsSteps.subtitlesTitle}
                            </p>
                            <span
                              aria-hidden="true"
                              className="inline-flex size-6 items-center justify-center rounded-md border border-[#4F8BFF]/55 bg-[#122047] text-white"
                            >
                              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="2" y="4" width="20" height="16" rx="2" />
                                <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
                              </svg>
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {t.controlsSteps.subtitlesBody}
                          </p>
                        </div>
                      </li>

                      {/* 3: Servers */}
                      <li className="flex items-start gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-950/60 text-xs font-bold text-emerald-300">
                          3
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-bold text-white leading-tight">
                              {t.controlsSteps.serversTitle}
                            </p>
                            <span
                              aria-hidden="true"
                              className="inline-flex size-6 items-center justify-center rounded-md border border-emerald-400/55 bg-emerald-950/50 text-emerald-200"
                            >
                              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="2" y="3" width="20" height="7" rx="2" />
                                <rect x="2" y="14" width="20" height="7" rx="2" />
                              </svg>
                            </span>
                            <span
                              aria-hidden="true"
                              className="inline-flex size-6 items-center justify-center rounded-md border border-white/15 bg-[#122047] text-[#8AB4FF]"
                            >
                              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                              </svg>
                            </span>
                            <span
                              aria-hidden="true"
                              className="inline-flex size-6 items-center justify-center rounded-md border border-white/15 bg-[#122047] text-[#8AB4FF]"
                            >
                              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <ellipse cx="12" cy="5" rx="9" ry="3" />
                                <path d="M3 5v14a9 3 0 0 0 18 0V5" />
                                <path d="M3 12a9 3 0 0 0 18 0" />
                              </svg>
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {t.controlsSteps.serversBody}
                          </p>
                        </div>
                      </li>

                      {/* 4: Settings */}
                      <li className="flex items-start gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[#4F8BFF]/40 bg-[#182754] text-xs font-bold text-[#8AB4FF]">
                          4
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-white leading-tight">
                              {t.controlsSteps.settingsTitle}
                            </p>
                            <span
                              aria-hidden="true"
                              className="inline-flex size-6 items-center justify-center rounded-md border border-[#4F8BFF]/55 bg-[#122047] text-white"
                            >
                              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="3" />
                                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                              </svg>
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {t.controlsSteps.settingsBody}
                          </p>
                        </div>
                      </li>
                    </ol>
                  </div>
                )}

                {step === 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                    {/* Left Visual Card */}
                    <div className="md:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0E1733]/75 p-3.5 sm:p-4 space-y-3">
                      {/* Top-right of player preview */}
                      <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-br from-[#061812] via-[#0b331b] to-[#06101d] p-3 min-h-[112px] flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] font-semibold text-white/80">
                            The Odyssey
                          </span>
                          <div className="relative inline-flex items-center gap-1 rounded-lg border-2 border-[#4F8BFF] bg-[#0F1836]/95 px-2 py-0.5 text-[9.5px] font-semibold text-white shadow-[0_0_16px_rgba(79,139,255,0.55)]">
                            <span className="absolute -left-2.5 -top-2 flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#0B1228]">
                              1
                            </span>
                            <span>Switch Server</span>
                          </div>
                        </div>
                        <p className="font-[family-name:var(--font-poppins)] text-xl font-black tracking-wide text-white/30 leading-none select-none">
                          THE
                        </p>
                      </div>

                      {/* Zoomed-in Switch Server pill */}
                      <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-br from-[#061812] via-[#0b2b18] to-[#06101d] px-5 py-6 flex items-center justify-center">
                        <div className="relative inline-flex items-center gap-2.5 rounded-xl border-2 border-[#4F8BFF] bg-[#0F1836]/95 px-5 py-3 text-base sm:text-lg font-bold text-white shadow-[0_0_26px_rgba(79,139,255,0.5)]">
                          <span className="absolute -left-3 -top-3 flex size-6 items-center justify-center rounded-full bg-white text-xs font-bold text-[#0B1228] shadow">
                            1
                          </span>
                          <svg
                            className="size-5 text-[#7CA8FF]"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                            <path d="M21 3v5h-5" />
                            <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                            <path d="M8 16H3v5" />
                          </svg>
                          <span>Switch Server</span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-400">
                        {t.switchCaption}
                      </p>
                    </div>

                    {/* Right Numbered Steps + Tip */}
                    <div className="md:col-span-5 flex flex-col justify-between gap-5 pt-1">
                      <ol className="space-y-4">
                        {t.switchSteps.map((item) => (
                          <li key={item.n} className="flex items-start gap-3">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[#4F8BFF]/40 bg-[#182754] text-xs font-bold text-[#8AB4FF]">
                              {item.n}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-white leading-tight">
                                  {item.title}
                                </p>
                                {item.n === 1 && (
                                  <span
                                    aria-hidden="true"
                                    className="inline-flex size-6 items-center justify-center rounded-md border border-[#4F8BFF]/55 bg-[#122047] text-[#7CA8FF]"
                                  >
                                    <svg
                                      className="size-3.5"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    >
                                      <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                                      <path d="M21 3v5h-5" />
                                      <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                                      <path d="M8 16H3v5" />
                                    </svg>
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                {item.body}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>

                      <div className="rounded-xl border border-[#2B3D70]/80 bg-[#0E1733]/90 p-3.5 text-xs leading-relaxed text-slate-300">
                        <strong className="font-semibold text-white">
                          {t.tipLabel}
                        </strong>{" "}
                        {t.switchTip}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    {/* Real control bar preview */}
                    <div className="rounded-2xl border border-white/[0.08] bg-[#090F22] p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                          </svg>
                          Focus
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="9" />
                            <path d="m10 8 6 4-6 4V8Z" fill="currentColor" />
                          </svg>
                          Auto Play: Off
                        </span>
                      </div>

                      {/* Multi-Server highlighted row */}
                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-[#4F8BFF]/80 bg-[#0E1836]/80 px-2.5 py-2 shadow-[0_0_20px_rgba(79,139,255,0.28)]">
                        <span className="text-[11px] font-semibold text-emerald-400 mr-1">
                          Multi-Server:
                        </span>
                        {multiPreview.map((name, idx) => (
                          <span
                            key={name}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              idx === 0
                                ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.45)]"
                                : "bg-white/[0.07] text-slate-300"
                            }`}
                          >
                            {name}
                          </span>
                        ))}
                      </div>

                      {/* Direct highlighted row */}
                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-emerald-400/75 bg-emerald-950/20 px-2.5 py-2 shadow-[0_0_20px_rgba(52,211,153,0.22)]">
                        <span className="text-[11px] font-semibold text-emerald-400 mr-1">
                          Direct:
                        </span>
                        {directPreview.map((name) => (
                          <span
                            key={name}
                            className="rounded-lg bg-white/[0.07] px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Two comparison cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-2xl border border-[#4F8BFF]/35 bg-[#0E1733]/75 p-4">
                        <h3 className="text-sm font-bold text-white">
                          Multi-Server
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {t.multiServerDesc}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-400/35 bg-[#0C1D28]/60 p-4">
                        <h3 className="text-sm font-bold text-white">Direct</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {t.directDesc}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <WatchTutorialDownloadTab
                    lang={lang}
                    device={downloadDevice}
                    onSelectDevice={(next) => {
                      setDownloadDevice(next);
                      setDownloadSubStep(0);
                    }}
                    subStep={downloadSubStep}
                    onSelectSubStep={setDownloadSubStep}
                  />
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-5 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={handleBack}
                  className="rounded-full border border-white/15 bg-white/[0.03] hover:bg-white/[0.09] px-5 py-2 text-xs sm:text-sm font-semibold text-slate-200 transition cursor-pointer"
                >
                  {isFirst ? t.skip : t.back}
                </button>

                {/* Progress dots */}
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`Step ${step + 1} of ${TAB_IDS.length}`}
                >
                  {TAB_IDS.map((tabId, idx) => (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => setStep(idx)}
                      aria-label={`Go to ${t.tabs[idx]}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === step
                          ? "w-6 bg-[#2F6BFF] shadow-[0_0_10px_rgba(47,107,255,0.65)]"
                          : "w-1.5 bg-white/20 hover:bg-white/40"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-full bg-[#2F6BFF] hover:bg-[#3B7BFF] px-6 py-2 text-xs sm:text-sm font-semibold text-white shadow-[0_0_22px_rgba(47,107,255,0.5)] transition cursor-pointer"
                >
                  {isLast ? t.done : t.next}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
