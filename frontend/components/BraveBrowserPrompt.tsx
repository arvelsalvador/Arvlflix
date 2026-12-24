"use client";

import { useEffect, useState } from "react";
import {
  HELP_LANG_CHANGE_EVENT,
  HELP_LANG_STORAGE_KEY,
  type HelpLang,
} from "@/components/WatchHelpButton";
import { getAppContext } from "@/lib/appContext";

const DISMISSED_KEY = "arvlflix_brave_prompt_dismissed";
const SNOOZE_UNTIL_KEY = "arvlflix_brave_prompt_snooze_until";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SHOW_DELAY_MS = 2500;

interface BraveNavigator extends Navigator {
  brave?: {
    isBrave?: () => Promise<boolean>;
  };
}

function getBraveDownloadUrl(): { url: string; platformLabel: string } {
  if (typeof navigator === "undefined") {
    return { url: "https://brave.com/download/", platformLabel: "PC / Mac" };
  }
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) {
    return {
      url: "https://play.google.com/store/apps/details?id=com.brave.browser",
      platformLabel: "Play Store",
    };
  }
  if (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ) {
    return {
      url: "https://apps.apple.com/app/brave-private-web-browser/id1052879175",
      platformLabel: "App Store",
    };
  }
  return { url: "https://brave.com/download/", platformLabel: "PC / Mac" };
}

async function detectBraveBrowser(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  try {
    const nav = navigator as BraveNavigator;
    if (typeof nav.brave?.isBrave === "function") {
      const result = await nav.brave.isBrave();
      if (result) return true;
    }
  } catch {
    // ignore detection errors
  }
  return /\bBrave\b/i.test(navigator.userAgent || "");
}

function isPromptSuppressed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(DISMISSED_KEY) === "1") return true;
    const snoozeRaw = window.localStorage.getItem(SNOOZE_UNTIL_KEY);
    if (snoozeRaw) {
      const until = Number(snoozeRaw);
      if (Number.isFinite(until) && Date.now() < until) return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function readLang(): HelpLang {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(HELP_LANG_STORAGE_KEY) === "tl"
      ? "tl"
      : "en";
  } catch {
    return "en";
  }
}

export default function BraveBrowserPrompt() {
  const [visible, setVisible] = useState(false);
  const [lang, setLang] = useState<HelpLang>(() => readLang());

  useEffect(() => {
    const onLangChange = () => setLang(readLang());
    window.addEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
    return () =>
      window.removeEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
  }, []);

  useEffect(() => {
    if (getAppContext() !== "browser" || isPromptSuppressed()) return;

    let cancelled = false;
    let timer: number | undefined;

    void detectBraveBrowser().then((isBrave) => {
      if (cancelled || isBrave) return;
      timer = window.setTimeout(() => {
        if (!cancelled && !isPromptSuppressed()) {
          setVisible(true);
        }
      }, SHOW_DELAY_MS);
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  const handleToggleLang = (next: HelpLang) => {
    setLang(next);
    try {
      window.localStorage.setItem(HELP_LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event(HELP_LANG_CHANGE_EVENT));
    } catch {
      // ignore storage errors
    }
  };

  const handleSnooze = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(
        SNOOZE_UNTIL_KEY,
        String(Date.now() + SNOOZE_MS)
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleDontShowAgain = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  if (!visible) return null;

  const { url: braveUrl } = getBraveDownloadUrl();
  const isTl = lang === "tl";

  return (
    <aside
      role="dialog"
      aria-label="Brave Browser recommendation"
      className="animate-arvl-popover-in fixed bottom-3 right-3 left-3 sm:left-auto sm:bottom-5 sm:right-5 z-50 sm:w-[340px] rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B1228]/95 p-3.5 text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Official Brave Browser lion logo */}
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] p-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/brave-logo.webp"
              alt=""
              width={28}
              height={28}
              className="size-7 object-contain"
            />
          </span>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FB542B]/15 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#FF8A6B]">
              {isTl ? "Rekomendado" : "Recommended"}
            </span>
            <h3 className="mt-0.5 text-xs sm:text-[13px] font-bold text-white leading-tight">
              {isTl ? "Mas mabilis sa Brave Browser" : "Better on Brave Browser"}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] p-0.5 text-[9.5px] font-semibold"
          >
            <button
              type="button"
              onClick={() => handleToggleLang("en")}
              className={`rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent px-1.5 py-0.5 transition cursor-pointer ${
                !isTl ? "bg-[#3568FF] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleToggleLang("tl")}
              className={`rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent px-1.5 py-0.5 transition cursor-pointer ${
                isTl ? "bg-[#3568FF] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              TL
            </button>
          </div>
          <button
            type="button"
            onClick={handleSnooze}
            aria-label="Close recommendation"
            className="flex size-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      <p className="mt-2 text-[11.5px] leading-snug text-slate-300">
        {isTl
          ? "Buksan ang ArvlFlix sa Brave Browser para mas mabilis ang stream at awtomatikong maharang ang mga pop-up ads mula sa mga video server."
          : "Open ArvlFlix in Brave Browser to maximize performance and automatically block pop-up ads from video servers."}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={braveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-gradient-to-r from-[#FB542B] to-[#FF3B1D] hover:brightness-110 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(251,84,43,0.4)] transition"
        >
          <span>{isTl ? "Kunin ang Brave ↗" : "Download Brave ↗"}</span>
        </a>
        <button
          type="button"
          onClick={handleSnooze}
          className="rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] hover:bg-white/[0.1] px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
        >
          {isTl ? "Mamaya" : "Maybe later"}
        </button>
      </div>

      <button
        type="button"
        onClick={handleDontShowAgain}
        className="mt-2 block w-full text-center text-[10px] text-slate-500 hover:text-slate-300 transition cursor-pointer"
      >
        {isTl ? "Huwag nang ipakita muli" : "Don't show again"}
      </button>
    </aside>
  );
}
