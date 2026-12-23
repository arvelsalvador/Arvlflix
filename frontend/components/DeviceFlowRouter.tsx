"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { getLowEndModeSnapshot } from "@/lib/lowEndMode";
import {
  getClientDeviceType,
  readStoredDeviceMode,
  saveStoredDeviceMode,
} from "@/lib/deviceDetection";
import {
  getAppContext,
  getAppRouteRedirect,
  getBrowserAppDownloadPrompt,
  type AppDownloadPromptTarget,
} from "@/lib/appContext";

const POST_SPLASH_DELAY_MS = 560;
const APP_PROMPT_DISMISSED_KEY = "arvlflix_app_prompt_dismissed";

const PROMPT_CONFIG = {
  phone: {
    badge: "Phone App · APK",
    title: "Get the ArvlFlix Phone App",
    description:
      "Stream movies, series, anime, and live sports faster with fullscreen playback and built-in ad & popup blocking.",
    downloadLabel: "Download Phone App",
    href: "/downloads/ArvlFlix-Phone.apk",
    filename: "ArvlFlix-Phone.apk",
  },
  tv: {
    badge: "Smart TV App · APK",
    title: "Get the ArvlFlix TV App",
    description:
      "Enjoy fullscreen streaming on your TV with full remote D-pad navigation and built-in ad & popup blocking.",
    downloadLabel: "Download TV App",
    href: "/downloads/ArvlFlix-TV.apk",
    filename: "ArvlFlix-TV.apk",
  },
} as const;

function readPromptDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(APP_PROMPT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function savePromptDismissed(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(APP_PROMPT_DISMISSED_KEY, "1");
  } catch {
    // Ignore storage errors (private browsing / restricted WebView)
  }
}

export default function DeviceFlowRouter() {
  const pathname = usePathname();
  const [promptTarget, setPromptTarget] =
    useState<AppDownloadPromptTarget>(null);
  const downloadButtonRef = useRef<HTMLAnchorElement | null>(null);
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);

  const dismissPrompt = useCallback(() => {
    savePromptDismissed();
    setPromptTarget(null);
  }, []);

  useEffect(() => {
    const currentPath =
      pathname ||
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const search =
      typeof window !== "undefined" ? window.location.search || "" : "";
    const appContext = getAppContext();
    const storedMode = readStoredDeviceMode();
    const deviceType = getClientDeviceType();

    const redirectTarget = getAppRouteRedirect({
      appContext,
      pathname: currentPath,
      search,
      storedMode,
      deviceType,
    });

    // Installed apps redirect blocked routes immediately without waiting for splash
    if (redirectTarget && appContext !== "browser") {
      if (redirectTarget === "/tv") {
        saveStoredDeviceMode("tv");
      }
      window.location.replace(redirectTarget);
      return;
    }

    const nextPrompt = getBrowserAppDownloadPrompt({
      appContext,
      pathname: currentPath,
      deviceType,
      dismissed: readPromptDismissed(),
    });

    const delay =
      nextPrompt && !getLowEndModeSnapshot() ? POST_SPLASH_DELAY_MS : 0;
    const timer = window.setTimeout(() => {
      setPromptTarget(nextPrompt);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!promptTarget) return;

    // Auto-focus primary Download button so TV remote OK/D-pad works immediately
    const focusTimer = window.setTimeout(() => {
      downloadButtonRef.current?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const code = e.keyCode;
      const buttons = [downloadButtonRef.current, continueButtonRef.current];

      // D-pad / Tab navigation between Download and Continue buttons
      if (
        key === "ArrowUp" ||
        key === "ArrowDown" ||
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "Tab" ||
        code === 37 ||
        code === 38 ||
        code === 39 ||
        code === 40
      ) {
        e.preventDefault();
        const activeIndex = buttons.findIndex(
          (el) => el !== null && el === document.activeElement
        );
        const nextIndex = activeIndex === 0 ? 1 : 0;
        buttons[nextIndex]?.focus();
        return;
      }

      // OK / Select / Enter / Space activates the currently focused button
      if (
        key === "Enter" ||
        key === " " ||
        key === "NumpadEnter" ||
        key === "Select" ||
        key === "Accept" ||
        code === 13 ||
        code === 23
      ) {
        e.preventDefault();
        if (document.activeElement === continueButtonRef.current) {
          dismissPrompt();
        } else {
          downloadButtonRef.current?.click();
        }
        return;
      }

      // Escape / TV Back button closes the pop-up
      if (
        key === "Escape" ||
        key === "Backspace" ||
        key === "GoBack" ||
        key === "BrowserBack" ||
        code === 4 ||
        code === 10009 ||
        code === 461
      ) {
        e.preventDefault();
        dismissPrompt();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [promptTarget, dismissPrompt]);

  if (!promptTarget) return null;

  const config = PROMPT_CONFIG[promptTarget];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-app-prompt-title"
      onClick={dismissPrompt}
      className="animate-arvl-backdrop-in fixed inset-0 z-[150] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-arvl-popover-in w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#0D1326] p-6 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
      >
        <span className="inline-flex items-center rounded-full border border-[#4F8BFF]/35 bg-[#2F6BFF]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#93B8FF]">
          {config.badge}
        </span>

        <h2
          id="device-app-prompt-title"
          className="mt-2.5 font-[family-name:var(--font-poppins)] text-lg font-bold text-white"
        >
          {config.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
          {config.description}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-2.5">
          <a
            ref={downloadButtonRef}
            href={config.href}
            download={config.filename}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(47,107,255,0.4)] transition hover:bg-[#3B7BFF] focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#0D1326] focus:scale-[1.02] cursor-pointer"
          >
            <svg
              className="h-4 w-4 shrink-0"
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
            <span>{config.downloadLabel}</span>
          </a>

          <button
            ref={continueButtonRef}
            type="button"
            onClick={dismissPrompt}
            className="flex items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.12] hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#0D1326] focus:scale-[1.02] cursor-pointer"
          >
            Continue on website
          </button>
        </div>
      </div>
    </div>
  );
}
