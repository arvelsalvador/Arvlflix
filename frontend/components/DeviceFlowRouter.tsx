"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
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

const PROMPT_DELAY_MS = 1250;
const PROMPT_EXIT_MS = 240;
const APP_PROMPT_DISMISSED_KEY = "arvlflix_app_prompt_dismissed";
const APP_PROMPT_HIDDEN_KEY = "arvlflix_app_prompt_hidden";

const PHONE_APK_HREF = "/downloads/ArvlFlix-Phone.apk";
const PHONE_APK_FILENAME = "ArvlFlix-Phone.apk";
const TV_APK_HREF = "/downloads/ArvlFlix-TV.apk";
const TV_APK_FILENAME = "ArvlFlix-TV.apk";

const PHONE_FEATURES = [
  {
    icon: "fullscreen" as const,
    title: "Fullscreen playback",
    description: "Watch without browser bars",
  },
  {
    icon: "shield" as const,
    title: "Ad and popup blocking",
    description: "Built in, nothing to set up",
  },
  {
    icon: "bolt" as const,
    title: "Faster streaming",
    description: "Movies, series, anime and live sports",
  },
] as const;

type FeatureIconKind = "fullscreen" | "shield" | "bolt";

function FeatureIcon({ kind }: { kind: FeatureIconKind }) {
  if (kind === "fullscreen") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      </svg>
    );
  }

  if (kind === "shield") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
  );
}

function DownloadArrowIcon() {
  return (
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
  );
}

function readPromptDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(APP_PROMPT_HIDDEN_KEY) === "1") {
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  try {
    return window.sessionStorage.getItem(APP_PROMPT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function savePromptDismissed(permanent: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(APP_PROMPT_DISMISSED_KEY, "1");
  } catch {
    // Ignore storage errors (private browsing / restricted WebView)
  }
  if (permanent) {
    try {
      window.localStorage.setItem(APP_PROMPT_HIDDEN_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }
}

export default function DeviceFlowRouter() {
  const pathname = usePathname();
  const [promptTarget, setPromptTarget] =
    useState<AppDownloadPromptTarget>(null);
  const [isClosing, setIsClosing] = useState(false);
  const isClosingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const downloadButtonRef = useRef<HTMLAnchorElement | null>(null);
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);
  const dontShowAgainButtonRef = useRef<HTMLButtonElement | null>(null);

  const closePrompt = useCallback((permanent: boolean) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    savePromptDismissed(permanent);
    setIsClosing(true);

    const exitDelay = getLowEndModeSnapshot() ? 0 : PROMPT_EXIT_MS;
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      isClosingRef.current = false;
      setPromptTarget(null);
      setIsClosing(false);
    }, exitDelay);
  }, []);

  const dismissForSession = useCallback(() => {
    closePrompt(false);
  }, [closePrompt]);

  const dismissPermanently = useCallback(() => {
    closePrompt(true);
  }, [closePrompt]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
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

    const delay = nextPrompt ? PROMPT_DELAY_MS : 0;
    const timer = window.setTimeout(() => {
      isClosingRef.current = false;
      setIsClosing(false);
      setPromptTarget(nextPrompt);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!promptTarget) return;

    // Lock background page scroll (including mobile touch scroll) while pop-up is open
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevBodyTouchAction = body.style.touchAction;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    body.style.touchAction = "none";

    // Auto-focus primary Download button only on TV so remote OK/D-pad works immediately
    const focusTimer =
      promptTarget === "tv"
        ? window.setTimeout(() => {
            downloadButtonRef.current?.focus();
          }, 0)
        : null;

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const code = e.keyCode;
      const buttons = [
        downloadButtonRef.current,
        continueButtonRef.current,
        dontShowAgainButtonRef.current,
      ].filter((el): el is HTMLAnchorElement | HTMLButtonElement => el !== null);

      // D-pad / Tab navigation across all buttons
      const isPrev =
        key === "ArrowUp" ||
        key === "ArrowLeft" ||
        (key === "Tab" && e.shiftKey) ||
        code === 37 ||
        code === 38;
      const isNext =
        key === "ArrowDown" ||
        key === "ArrowRight" ||
        (key === "Tab" && !e.shiftKey) ||
        code === 39 ||
        code === 40;

      if ((isPrev || isNext) && buttons.length > 0) {
        e.preventDefault();
        const activeIndex = buttons.findIndex(
          (el) => el === document.activeElement
        );
        const delta = isPrev ? -1 : 1;
        const nextIndex =
          activeIndex === -1
            ? 0
            : (activeIndex + delta + buttons.length) % buttons.length;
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
          dismissForSession();
        } else if (document.activeElement === dontShowAgainButtonRef.current) {
          dismissPermanently();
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
        dismissForSession();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      if (focusTimer !== null) {
        window.clearTimeout(focusTimer);
      }
      window.removeEventListener("keydown", onKeyDown, true);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.touchAction = prevBodyTouchAction;
    };
  }, [promptTarget, dismissForSession, dismissPermanently]);

  if (!promptTarget) return null;

  const backdropAnim = isClosing
    ? "animate-arvl-backdrop-out"
    : "animate-arvl-backdrop-in";

  // Mobile-only bottom sheet design (Android & iPhone browsers)
  if (promptTarget === "phone") {
    const sheetAnim = isClosing
      ? "animate-arvl-sheet-out"
      : "animate-arvl-sheet-in";

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-app-prompt-title"
        onClick={dismissForSession}
        className={`${backdropAnim} fixed inset-0 z-[150] flex items-end justify-center bg-black/65 backdrop-blur-[2px] touch-none overscroll-none`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${sheetAnim} w-full max-w-md rounded-t-[28px] border-t border-white/[0.1] bg-[#0C1224] px-6 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-left text-white shadow-[0_-12px_50px_rgba(0,0,0,0.75)]`}
        >
          <div
            className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/20"
            aria-hidden="true"
          />

          <Image
            src={logoMark}
            alt="ArvlFlix"
            width={60}
            height={60}
            priority
            className="h-[60px] w-[60px] object-contain"
          />

          <h2
            id="device-app-prompt-title"
            className="mt-4 font-[family-name:var(--font-poppins)] text-[22px] font-bold tracking-tight text-white"
          >
            Get the ArvlFlix app
          </h2>
          <p className="mt-1 text-sm text-slate-400">Free Android APK</p>

          <ul className="mt-6 space-y-4">
            {PHONE_FEATURES.map((feature) => (
              <li key={feature.title} className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#19223A] text-[#7BA8FF]">
                  <FeatureIcon kind={feature.icon} />
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold leading-snug text-white">
                    {feature.title}
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-slate-400">
                    {feature.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-7">
            <a
              ref={downloadButtonRef}
              href={PHONE_APK_HREF}
              download={PHONE_APK_FILENAME}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3478FF] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_28px_rgba(52,120,255,0.35)] transition hover:bg-[#4685FF] active:scale-[0.99] focus:outline-none cursor-pointer"
            >
              <DownloadArrowIcon />
              <span>Download app</span>
            </a>

            <button
              ref={continueButtonRef}
              type="button"
              onClick={dismissForSession}
              className="mt-2.5 flex w-full items-center justify-center rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:text-white focus:outline-none cursor-pointer"
            >
              Continue on website
            </button>

            <button
              ref={dontShowAgainButtonRef}
              type="button"
              onClick={dismissPermanently}
              className="mt-0.5 flex w-full items-center justify-center rounded-xl px-4 py-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-300 focus:outline-none cursor-pointer"
            >
              Don&apos;t show this again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Separate landscape centered TV modal (Smart TV browsers)
  const tvModalAnim = isClosing
    ? "animate-arvl-popover-out"
    : "animate-arvl-popover-in";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-app-prompt-title"
      onClick={dismissForSession}
      className={`${backdropAnim} fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-6 touch-none overscroll-none`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${tvModalAnim} w-full max-w-[820px] rounded-[28px] border border-white/[0.12] bg-[#0F1528] px-8 py-9 text-left text-white shadow-[0_28px_80px_rgba(0,0,0,0.85)] sm:px-12 sm:py-11`}
      >
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-[1.15fr_1fr] md:gap-12">
          {/* Left column: Title, subtitle, and 3 feature rows */}
          <div>
            <h2
              id="device-app-prompt-title"
              className="font-[family-name:var(--font-poppins)] text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-[34px]"
            >
              Get the ArvlFlix TV app
            </h2>
            <p className="mt-2.5 text-sm text-slate-400 sm:text-[15px]">
              Free APK for Android TV
            </p>

            <ul className="mt-7 space-y-4">
              {PHONE_FEATURES.map((feature) => (
                <li key={feature.title} className="flex items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1A233D] text-[#7BA8FF]">
                    <FeatureIcon kind={feature.icon} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold leading-snug text-white">
                      {feature.title}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-snug text-slate-400">
                      {feature.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Right column: Stacked TV remote-focusable buttons + helper text */}
          <div className="flex flex-col justify-center">
            <div className="space-y-4">
              <a
                ref={downloadButtonRef}
                href={TV_APK_HREF}
                download={TV_APK_FILENAME}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#3478FF] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#4685FF] focus:outline-none focus:ring-[3px] focus:ring-white focus:ring-offset-[4px] focus:ring-offset-[#0F1528] cursor-pointer"
              >
                <DownloadArrowIcon />
                <span>Download TV app</span>
              </a>

              <button
                ref={continueButtonRef}
                type="button"
                onClick={dismissForSession}
                className="flex w-full items-center justify-center rounded-2xl bg-[#1A233C] px-6 py-4 text-base font-semibold text-slate-200 transition hover:bg-[#232F4F] hover:text-white focus:outline-none focus:ring-[3px] focus:ring-white focus:ring-offset-[4px] focus:ring-offset-[#0F1528] focus:text-white cursor-pointer"
              >
                Continue on website
              </button>

              <button
                ref={dontShowAgainButtonRef}
                type="button"
                onClick={dismissPermanently}
                className="flex w-full items-center justify-center rounded-2xl px-6 py-2.5 text-sm font-medium text-slate-400 transition hover:text-slate-200 focus:outline-none focus:ring-[3px] focus:ring-white focus:ring-offset-[4px] focus:ring-offset-[#0F1528] focus:text-white cursor-pointer"
              >
                Don&apos;t show this again
              </button>
            </div>

            <p className="mt-4 text-center text-xs text-slate-400 sm:text-[13px]">
              Use the arrows to move, press OK to select
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
