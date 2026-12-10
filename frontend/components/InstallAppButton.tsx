"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mqStandalone = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mqStandalone || iosStandalone);
}

function detectIOS(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1)
  );
}

function subscribeNoop() {
  return () => {};
}

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedOverride, setInstalledOverride] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    detectStandalone,
    () => false
  );
  const isIOS = useSyncExternalStore(subscribeNoop, detectIOS, () => false);
  const isInstalled = isStandalone || installedOverride;

  useEffect(() => {
    // Register lightweight service worker so Chrome/Android can fire beforeinstallprompt
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors (e.g. non-HTTPS local preview)
      });
    }

    const handleBeforeInstall = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setInstalledOverride(true);
      setDeferredPrompt(null);
      setShowGuideModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuideModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuideModal]);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setInstalledOverride(true);
        }
        setDeferredPrompt(null);
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        aria-label="Download ArvlFlix App for Phone, PC, or Android TV"
        title="Download ArvlFlix App (Android, Windows, Mac, and Android TV APK)"
        className="group inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/35 bg-[#2F6BFF]/15 px-3.5 py-1.5 text-xs font-semibold text-[#C5D9FF] backdrop-blur-md shadow-[0_6px_20px_rgba(47,107,255,0.2)] transition-all duration-200 hover:border-[#6B9EFF]/60 hover:bg-[#2F6BFF]/25 hover:text-white active:scale-[0.98] disabled:opacity-60 cursor-pointer"
      >
        <svg
          className="h-3.5 w-3.5 text-[#7BA8FF] transition-transform duration-200 group-hover:translate-y-0.5"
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
        <span>{installing ? "Installing..." : "Download App"}</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-app-modal-title"
          onClick={() => setShowGuideModal(false)}
          className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-arvl-popover-in w-full max-w-sm max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0D1326] p-5 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="install-app-modal-title"
                  className="font-[family-name:var(--font-poppins)] text-base font-bold text-white"
                >
                  Install ArvlFlix App
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Install on Android, Windows, Mac, or download the Android TV
                  APK below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="shrink-0 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-300 transition hover:bg-white/[0.12] hover:text-white cursor-pointer"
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

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs text-slate-200">
                <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[11px] font-bold text-white">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Tap the <strong className="text-white">Share</strong> icon
                    in Safari&apos;s toolbar at the bottom of your screen.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[11px] font-bold text-white">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Scroll down and tap{" "}
                    <strong className="text-white">Add to Home Screen</strong>,
                    then tap <strong className="text-white">Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs text-slate-200">
                <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[11px] font-bold text-white">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Open your browser menu (<strong className="text-white">⋮</strong>{" "}
                    or <strong className="text-white">⋯</strong>) in the corner.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[11px] font-bold text-white">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Select <strong className="text-white">Install app</strong>{" "}
                    or <strong className="text-white">Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Android TV / Google TV
                </span>
                <Link
                  href="/tv-app"
                  onClick={() => setShowGuideModal(false)}
                  className="text-[11px] font-semibold text-[#8AB4FF] hover:text-white transition"
                >
                  TV Guide &rarr;
                </Link>
              </div>
              <a
                href="/downloads/ArvlFlix-TV.apk?v=1.1"
                download="ArvlFlix-TV-v1.1.apk"
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 py-2 text-xs font-semibold text-emerald-100 transition"
              >
                <span>Download TV App (.APK)</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full rounded-xl bg-[#2F6BFF] py-2 text-xs font-semibold text-white transition hover:bg-[#3B76FF] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
