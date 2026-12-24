"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import tvAppVersion from "@/public/downloads/tv-app-version.json";
import phoneAppVersion from "@/public/downloads/phone-app-version.json";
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

const PHONE_APK_FILENAME = `ArvlFlix-Phone-v${phoneAppVersion.versionName}.apk`;
const PHONE_APK_HREF = `/downloads/${PHONE_APK_FILENAME}`;
const TV_APK_FILENAME = `ArvlFlix-TV-v${tvAppVersion.versionName}.apk`;
const TV_APK_HREF = `/downloads/${TV_APK_FILENAME}`;

const FEATURES = [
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
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const isClosingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const downloadButtonRef = useRef<HTMLAnchorElement | null>(null);
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);
  const dontShowAgainButtonRef = useRef<HTMLButtonElement | null>(null);
  const tvCloseButtonRef = useRef<HTMLButtonElement | null>(null);

  const closePrompt = useCallback((permanent: boolean) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    savePromptDismissed(permanent);
    setIsClosing(true);

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      isClosingRef.current = false;
      setPromptTarget(null);
      setIsClosing(false);
      setDontShowAgain(false);
    }, PROMPT_EXIT_MS);
  }, []);

  const closeMobilePrompt = useCallback(() => {
    closePrompt(dontShowAgain);
  }, [closePrompt, dontShowAgain]);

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
      setDontShowAgain(false);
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

    // TV remote D-pad / OK / Back handling
    let focusTimer: number | null = null;
    let onKeyDown: ((e: KeyboardEvent) => void) | null = null;

    if (promptTarget === "tv") {
      focusTimer = window.setTimeout(() => {
        downloadButtonRef.current?.focus();
      }, 0);

      onKeyDown = (e: KeyboardEvent) => {
        const key = e.key;
        const code = e.keyCode;
        const buttons = [
          downloadButtonRef.current,
          continueButtonRef.current,
          dontShowAgainButtonRef.current,
          tvCloseButtonRef.current,
        ].filter(
          (el): el is HTMLAnchorElement | HTMLButtonElement => el !== null
        );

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
          if (
            document.activeElement === continueButtonRef.current ||
            document.activeElement === tvCloseButtonRef.current
          ) {
            dismissForSession();
          } else if (
            document.activeElement === dontShowAgainButtonRef.current
          ) {
            dismissPermanently();
          } else {
            downloadButtonRef.current?.click();
          }
          return;
        }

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
    }

    return () => {
      if (focusTimer !== null) {
        window.clearTimeout(focusTimer);
      }
      if (onKeyDown) {
        window.removeEventListener("keydown", onKeyDown, true);
      }
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.touchAction = prevBodyTouchAction;
    };
  }, [promptTarget, dismissForSession, dismissPermanently]);

  if (!promptTarget) return null;

  const backdropAnim = isClosing
    ? "animate-arvl-prompt-backdrop-out"
    : "animate-arvl-prompt-backdrop-in";
  const modalAnim = isClosing
    ? "animate-arvl-prompt-out"
    : "animate-arvl-prompt-in";

  // Mobile-only centered card pop-up (Android & iPhone browsers)
  if (promptTarget === "phone") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-app-prompt-title"
        className={`${backdropAnim} fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 touch-none overscroll-none`}
      >
        <div
          className={`${modalAnim} relative w-full max-w-[360px] rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0C1224] p-6 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
        >
          <div className="flex items-start justify-between gap-3">
            <Image
              src={logoMark}
              alt="ArvlFlix"
              width={64}
              height={64}
              priority
              className="h-16 w-16 object-contain"
            />
            <button
              type="button"
              onClick={closeMobilePrompt}
              aria-label="Close app download pop-up"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.08] text-slate-300 transition hover:bg-white/[0.15] hover:text-white focus:outline-none cursor-pointer"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>

          <h2
            id="device-app-prompt-title"
            className="mt-4 font-[family-name:var(--font-poppins)] text-[22px] font-bold tracking-tight text-white"
          >
            Get the ArvlFlix app
          </h2>
          <p className="mt-1 text-sm text-slate-400">Free Android APK</p>

          <ul className="mt-6 space-y-4">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#19223A] text-[#7BA8FF]">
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
              onClick={closeMobilePrompt}
              className="flex w-full items-center justify-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#4778FF] active:scale-[0.99] focus:outline-none cursor-pointer"
            >
              <DownloadArrowIcon />
              <span>Download app</span>
            </a>

            <button
              ref={continueButtonRef}
              type="button"
              onClick={closeMobilePrompt}
              className="mt-2.5 flex w-full items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:text-white focus:outline-none cursor-pointer"
            >
              Continue on website
            </button>
          </div>

          <div className="mt-3 border-t-[1.7px] border-[var(--arvl-outline-color)] pt-4 flex items-center justify-center">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-400 select-none cursor-pointer">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 items-center justify-center rounded-[var(--arvl-radius-tag)] border-[1.7px] transition ${
                  dontShowAgain
                    ? "border-transparent bg-[#3568FF] text-white"
                    : "border-[var(--arvl-outline-color)] bg-transparent text-transparent"
                }`}
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>Don&apos;t show this again</span>
            </label>
          </div>
        </div>
      </div>
    );
  }

  // Separate landscape centered TV modal (Smart TV browsers)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-app-prompt-title"
      className={`${backdropAnim} fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-6 touch-none overscroll-none`}
    >
      <div
        className={`${modalAnim} relative w-full max-w-[820px] rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0F1528] px-8 py-9 text-left text-white shadow-[0_28px_80px_rgba(0,0,0,0.85)] sm:px-12 sm:py-11`}
      >
        <button
          ref={tvCloseButtonRef}
          type="button"
          onClick={dismissForSession}
          aria-label="Close TV app download pop-up"
          className="absolute top-5 right-5 flex h-10 w-10 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.08] text-slate-300 transition hover:bg-white/[0.15] hover:text-white focus:outline-none focus:border-transparent focus:bg-[#3568FF] focus:text-white focus:scale-105 cursor-pointer"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-[1.15fr_1fr] md:gap-12">
          {/* Left column: Bigger logo (no outline/glow), title, subtitle, and 3 feature rows */}
          <div>
            <Image
              src={logoMark}
              alt="ArvlFlix"
              width={64}
              height={64}
              priority
              className="h-16 w-16 object-contain"
            />

            <h2
              id="device-app-prompt-title"
              className="mt-4 font-[family-name:var(--font-poppins)] text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-[34px]"
            >
              Get the ArvlFlix TV app
            </h2>
            <p className="mt-2 text-sm text-slate-400 sm:text-[15px]">
              Free APK for Android TV
            </p>

            <ul className="mt-6 space-y-4">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="flex items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#1A233D] text-[#7BA8FF]">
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
                onClick={dismissForSession}
                className="flex w-full items-center justify-center gap-2.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#4778FF] focus:outline-none focus:bg-[#4778FF] focus:scale-[1.02] cursor-pointer"
              >
                <DownloadArrowIcon />
                <span>Download TV app</span>
              </a>

              <button
                ref={continueButtonRef}
                type="button"
                onClick={dismissForSession}
                className="flex w-full items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#1A233C] px-6 py-4 text-base font-semibold text-slate-200 transition hover:bg-[#232F4F] hover:text-white focus:outline-none focus:border-transparent focus:bg-[#3568FF] focus:text-white focus:scale-[1.02] cursor-pointer"
              >
                Continue on website
              </button>

              <button
                ref={dontShowAgainButtonRef}
                type="button"
                onClick={dismissPermanently}
                className="flex w-full items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent px-6 py-2.5 text-sm font-medium text-slate-400 transition hover:text-slate-200 focus:outline-none focus:bg-white/[0.08] focus:text-white focus:scale-[1.02] cursor-pointer"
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
