"use client";

<<<<<<< HEAD
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import qrcode from "qrcode-generator";
import { useDeviceType } from "@/lib/deviceDetection";
=======
import { useEffect, useState, useSyncExternalStore } from "react";
>>>>>>> da7dfa075667d4a09039e5ce0350ab66f9256f32

const APK_DOWNLOAD_PATH = "/downloads/ArvlFlix-TV.apk?v=1.1";
const APK_PUBLIC_PATH = "/downloads/ArvlFlix-TV.apk";
const APK_FILENAME = "ArvlFlix.apk";
const TV_APP_PATH = "/tv-app";
const DEFAULT_SITE_ORIGIN = "https://arvlflix.vercel.app";

interface QrMatrix {
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mqStandalone = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mqStandalone || iosStandalone);
}

function isLocalOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname === "0.0.0.0"
    );
  } catch {
    return true;
  }
}

function getShareOrigin(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, "");
  if (configured && !isLocalOrigin(configured)) {
    return configured;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    const current = window.location.origin.replace(/\/$/, "");
    if (!isLocalOrigin(current)) return current;
  }
  return DEFAULT_SITE_ORIGIN;
}

function formatShortLink(fullUrl: string): string {
  return fullUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function subscribeNoop() {
  return () => {};
}

function QrCodeSvg({ value, label }: { value: string; label: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const matrix = qr as unknown as QrMatrix;
    const count = matrix.getModuleCount();
    const margin = 2;
    const parts: string[] = [];
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (matrix.isDark(r, c)) {
          parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return { size: count + margin * 2, path: parts.join("") };
  }, [value]);

  return (
    <div className="mx-auto inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-inner">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${size} ${size}`}
        className="h-28 w-28 sm:h-32 sm:w-32"
        shapeRendering="crispEdges"
      >
        <rect width={size} height={size} fill="#ffffff" />
        <path d={path} fill="#050b1f" />
      </svg>
    </div>
  );
}

const BUTTON_CLASS =
  "group inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/35 bg-[#2F6BFF]/15 px-3.5 py-1.5 text-xs font-semibold text-[#C5D9FF] backdrop-blur-md shadow-[0_6px_20px_rgba(47,107,255,0.2)] transition-all duration-200 hover:border-[#6B9EFF]/60 hover:bg-[#2F6BFF]/25 hover:text-white active:scale-[0.98] cursor-pointer";

function DownloadIcon() {
  return (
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
  );
}

export default function InstallAppButton() {
  const [showModal, setShowModal] = useState(false);
  const deviceType = useDeviceType();
  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    detectStandalone,
    () => false
  );

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors (e.g. non-HTTPS local preview)
      });
    }
  }, []);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  if (isStandalone) return null;

<<<<<<< HEAD
  // Android phone / tablet: download the APK directly
  if (deviceType === "android") {
    return (
      <a
        href={APK_DOWNLOAD_PATH}
        download={APK_FILENAME}
        aria-label="Download ArvlFlix Android App (.APK)"
        title="Download ArvlFlix Android App (.APK)"
        className={BUTTON_CLASS}
=======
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
        aria-label="Download ArvlFlix App for Phone or PC"
        title="Download ArvlFlix App (Android, Windows, and Mac)"
        className="group inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/35 bg-[#2F6BFF]/15 px-3.5 py-1.5 text-xs font-semibold text-[#C5D9FF] backdrop-blur-md shadow-[0_6px_20px_rgba(47,107,255,0.2)] transition-all duration-200 hover:border-[#6B9EFF]/60 hover:bg-[#2F6BFF]/25 hover:text-white active:scale-[0.98] disabled:opacity-60 cursor-pointer"
>>>>>>> da7dfa075667d4a09039e5ce0350ab66f9256f32
      >
        <DownloadIcon />
        <span>Download App</span>
      </a>
    );
  }

  // Smart TV browser on main site: link directly to the TV app page
  if (deviceType === "tv") {
    return (
      <Link
        href={TV_APP_PATH}
        aria-label="Get the ArvlFlix TV App"
        title="Get the ArvlFlix TV App (.APK)"
        className={BUTTON_CLASS}
      >
        <DownloadIcon />
        <span>Get the TV app</span>
      </Link>
    );
  }

  // iPhone / iPad: show "Add to Home Screen" guide trigger
  if (deviceType === "ios") {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          aria-label="Add ArvlFlix to Home Screen"
          title="Add ArvlFlix to your iPhone Home Screen"
          className={BUTTON_CLASS}
        >
          <svg
            className="h-3.5 w-3.5 text-[#7BA8FF]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
<<<<<<< HEAD
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          <span>Add to Home Screen</span>
        </button>

        {showModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-modal-title"
            onClick={() => setShowModal(false)}
            className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-arvl-popover-in w-full max-w-sm max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0D1326] p-5 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="ios-install-modal-title"
                    className="font-[family-name:var(--font-poppins)] text-base font-bold text-white"
                  >
                    Add to Home Screen
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Pin ArvlFlix to your iPhone for quick fullscreen access.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  aria-label="Close Add to Home Screen instructions"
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
=======
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="install-app-modal-title"
                  className="font-[family-name:var(--font-poppins)] text-base font-bold text-white"
                >
                  Install ArvlFlix App
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Install ArvlFlix as an app on Android, Windows, or Mac.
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
>>>>>>> da7dfa075667d4a09039e5ce0350ab66f9256f32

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

<<<<<<< HEAD
              <button
                type="button"
                onClick={() => setShowModal(false)}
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

  // Desktop / laptop / unknown: popup with "Get the TV app" & "Get the phone app" (short links + QR codes)
  const origin = getShareOrigin();
  const tvAppUrl = `${origin}${TV_APP_PATH}`;
  const phoneApkUrl = `${origin}${APK_PUBLIC_PATH}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        aria-label="Download ArvlFlix App for TV or Phone"
        title="Get the ArvlFlix TV app or Android phone app"
        className={BUTTON_CLASS}
      >
        <DownloadIcon />
        <span>Download App</span>
      </button>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="download-app-modal-title"
          onClick={() => setShowModal(false)}
          className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-arvl-popover-in w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0D1326] p-5 sm:p-6 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="download-app-modal-title"
                  className="font-[family-name:var(--font-poppins)] text-base sm:text-lg font-bold text-white"
                >
                  Download ArvlFlix App
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Scan a QR code or use a link below for your TV or Android
                  phone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close download menu"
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

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Get the TV app */}
              <div className="flex flex-col rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Android TV · Google TV · Fire TV
                </span>
                <h3 className="mt-1 text-sm font-bold text-white">
                  Get the TV app
                </h3>
                <div className="my-3">
                  <QrCodeSvg
                    value={tvAppUrl}
                    label="QR code for ArvlFlix TV app page"
                  />
                </div>
                <p
                  className="truncate rounded-lg border border-white/[0.08] bg-black/30 px-2.5 py-1.5 font-mono text-[11px] text-emerald-200"
                  title={tvAppUrl}
                >
                  {formatShortLink(tvAppUrl)}
                </p>
                <Link
                  href={TV_APP_PATH}
                  onClick={() => setShowModal(false)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 hover:text-white"
                >
                  <span>Get the TV app</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>

              {/* Get the phone app */}
              <div className="flex flex-col rounded-xl border border-[#4F8BFF]/25 bg-[#2F6BFF]/[0.08] p-4 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#93B8FF]">
                  Android Phone &amp; Tablet
                </span>
                <h3 className="mt-1 text-sm font-bold text-white">
                  Get the phone app
                </h3>
                <div className="my-3">
                  <QrCodeSvg
                    value={phoneApkUrl}
                    label="QR code for ArvlFlix Android phone APK"
                  />
                </div>
                <p
                  className="truncate rounded-lg border border-white/[0.08] bg-black/30 px-2.5 py-1.5 font-mono text-[11px] text-[#C5D9FF]"
                  title={phoneApkUrl}
                >
                  {formatShortLink(phoneApkUrl)}
                </p>
                <a
                  href={APK_DOWNLOAD_PATH}
                  download={APK_FILENAME}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2F6BFF] py-2 text-xs font-semibold text-white transition hover:bg-[#3B76FF]"
                >
                  <span>Download APK</span>
                </a>
              </div>
            </div>
=======
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full rounded-xl bg-[#2F6BFF] py-2 text-xs font-semibold text-white transition hover:bg-[#3B76FF] cursor-pointer"
            >
              Got it
            </button>
>>>>>>> da7dfa075667d4a09039e5ce0350ab66f9256f32
          </div>
        </div>
      )}
    </>
  );
}
