"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";
import { useMobileLang } from "../model/mobileI18n";
import { DownloadIcon } from "./MobileIcons";

export interface MobileAppVersionManifest {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes?: string;
  changes?: string[];
}

interface MobileAppBridgeApi {
  isMobileApk?: () => boolean;
  getVersionCode?: () => number;
  getVersionName?: () => string;
  downloadAndInstallUpdate?: (apkUrl: string) => void;
  wasJustUpdated?: () => boolean;
  clearJustUpdated?: () => void;
  setMandatoryUpdateOpen?: (open: boolean) => void;
}

type UpdateDownloadState =
  | "idle"
  | "downloading"
  | "installing"
  | "permission"
  | "fallback"
  | "error";

const LAST_SEEN_VERSION_KEY = "arvlflix_last_seen_apk_version_v1";
const PENDING_WHATS_NEW_KEY = "arvlflix_pending_whats_new_v1";

function getBridge(): MobileAppBridgeApi | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as Window & { ArvlFlixMobileApp?: MobileAppBridgeApi })
    .ArvlFlixMobileApp;
  return bridge?.isMobileApk?.() ? bridge : null;
}

function readStoredNumber(key: string): number {
  if (typeof window === "undefined") return 0;
  try {
    return Number(window.localStorage.getItem(key) || "0") || 0;
  } catch {
    return 0;
  }
}

function writeStoredNumber(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors
  }
}

export function useMobileAppUpdate() {
  const [isApk] = useState<boolean>(() => Boolean(getBridge()));
  const [installedVersionCode] = useState<number>(() => {
    const bridge = getBridge();
    if (!bridge) return 0;
    try {
      return typeof bridge.getVersionCode === "function"
        ? Number(bridge.getVersionCode()) || 0
        : 0;
    } catch {
      return 0;
    }
  });
  const [installedVersionName] = useState<string>(() => {
    const bridge = getBridge();
    if (!bridge) return "";
    try {
      return typeof bridge.getVersionName === "function"
        ? bridge.getVersionName() || ""
        : "";
    } catch {
      return "";
    }
  });

  const [remote, setRemote] = useState<MobileAppVersionManifest | null>(null);
  const [checking, setChecking] = useState<boolean>(false);
  const [downloadState, setDownloadState] = useState<UpdateDownloadState>("idle");
  const [progress, setProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const bridge = getBridge();
    if (!bridge) return false;
    let currentCode = 0;
    try {
      currentCode =
        typeof bridge.getVersionCode === "function"
          ? Number(bridge.getVersionCode()) || 0
          : 0;
    } catch {
      currentCode = 0;
    }
    if (currentCode <= 0) return false;
    try {
      if (typeof bridge.wasJustUpdated === "function" && bridge.wasJustUpdated()) {
        return true;
      }
    } catch {
      // Ignore bridge errors
    }
    const lastSeen = readStoredNumber(LAST_SEEN_VERSION_KEY);
    const pendingTarget = readStoredNumber(PENDING_WHATS_NEW_KEY);
    if (pendingTarget > 0 && currentCode >= pendingTarget) {
      return true;
    }
    if (lastSeen > 0 && currentCode > lastSeen) {
      return true;
    }
    if (lastSeen === 0) {
      writeStoredNumber(LAST_SEEN_VERSION_KEY, currentCode);
    }
    return false;
  });

  const checkForUpdate = useCallback(async () => {
    if (!getBridge()) return;
    setChecking(true);
    try {
      const res = await fetch(
        `/downloads/phone-app-version.json?t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as MobileAppVersionManifest;
      if (data && typeof data.versionCode === "number" && data.apkUrl) {
        setRemote(data);
      }
    } catch {
      // Ignore offline/network errors during background version check
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!isApk) return;
    let active = true;
    fetch(`/downloads/phone-app-version.json?t=${Date.now()}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MobileAppVersionManifest | null) => {
        if (
          active &&
          data &&
          typeof data.versionCode === "number" &&
          data.apkUrl
        ) {
          setRemote(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isApk]);

  useEffect(() => {
    if (!isApk) return;
    const onNativeUpdateState = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          state?: UpdateDownloadState;
          progress?: number;
          message?: string;
        }>
      ).detail;
      if (!detail?.state) return;
      setDownloadState(detail.state);
      if (typeof detail.progress === "number") {
        setProgress(detail.progress);
      }
      setStatusMessage(detail.message || "");
    };

    window.addEventListener("arvlflix-update-state", onNativeUpdateState);
    return () => {
      window.removeEventListener("arvlflix-update-state", onNativeUpdateState);
    };
  }, [isApk]);

  const hasUpdate = Boolean(
    isApk && remote && remote.versionCode > installedVersionCode
  );

  const startUpdate = useCallback(() => {
    if (!remote?.apkUrl) return;
    writeStoredNumber(PENDING_WHATS_NEW_KEY, remote.versionCode);
    const bridge = getBridge();
    const versionedUrl = `${remote.apkUrl}${
      remote.apkUrl.includes("?") ? "&" : "?"
    }v=${encodeURIComponent(remote.versionName || String(remote.versionCode))}`;

    if (typeof bridge?.downloadAndInstallUpdate === "function") {
      setDownloadState("downloading");
      setProgress(0);
      setStatusMessage("");
      bridge.downloadAndInstallUpdate(versionedUrl);
    } else {
      // Fallback for older APK builds (<= v1.0.2) without native installer bridge
      setDownloadState("fallback");
      setProgress(0);
      setStatusMessage("");
      const a = document.createElement("a");
      a.href = versionedUrl;
      a.download = "ArvlFlix-Phone.apk";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }, [remote]);

  const dismissWhatsNew = useCallback(() => {
    setShowWhatsNew(false);
    try {
      getBridge()?.clearJustUpdated?.();
    } catch {
      // Ignore bridge errors
    }
    if (installedVersionCode > 0) {
      writeStoredNumber(LAST_SEEN_VERSION_KEY, installedVersionCode);
    }
    try {
      window.localStorage.removeItem(PENDING_WHATS_NEW_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [installedVersionCode]);

  return {
    isApk,
    installedVersionCode,
    installedVersionName,
    remote,
    hasUpdate,
    checking,
    showWhatsNew,
    downloadState,
    progress,
    statusMessage,
    checkForUpdate,
    startUpdate,
    dismissWhatsNew,
  };
}

function ChangesList({
  title,
  changes,
  notes,
}: {
  title: string;
  changes?: string[];
  notes?: string;
}) {
  const items = Array.isArray(changes) && changes.length > 0 ? changes : notes ? [notes] : [];
  if (items.length === 0) return null;
  return (
    <div className="mt-4 rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#070E28]/85 p-3.5 text-left">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#7FA6FF]">
        {title}
      </p>
      <ul className="mt-2 space-y-2">
        {items.map((line, i) => (
          <li key={i} className="flex items-start gap-2 text-[12.5px] leading-[1.45] text-[#CBD8F5]">
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2E6BFF]/25 text-[#6B9BFF]">
              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MobileUpdatePrompt() {
  const { t } = useMobileLang();
  const {
    hasUpdate,
    showWhatsNew,
    installedVersionName,
    remote,
    downloadState,
    progress,
    statusMessage,
    startUpdate,
    dismissWhatsNew,
  } = useMobileAppUpdate();

  const [dismissedVersionCode, setDismissedVersionCode] = useState<number>(0);

  const showingWhatsNew = Boolean(showWhatsNew && !hasUpdate && remote);
  const showingUpdatePrompt = Boolean(
    hasUpdate && remote && remote.versionCode !== dismissedVersionCode
  );
  const isModalOpen = showingWhatsNew || showingUpdatePrompt;

  // Lock background page scrolling while any update popup is visible
  useEffect(() => {
    if (!isModalOpen) return;
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevBodyTouchAction = body.style.touchAction;

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overscrollBehavior = "none";
    body.style.touchAction = "none";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.touchAction = prevBodyTouchAction;
      window.scrollTo(0, scrollY);
    };
  }, [isModalOpen]);

  // Updates are optional so never lock the native APK back button
  useEffect(() => {
    try {
      getBridge()?.setMandatoryUpdateOpen?.(false);
    } catch {
      // Ignore bridge errors
    }
  }, [showingUpdatePrompt]);

  // 1. Post-update "What's New" popup (shown once right after update completes & restarts)
  if (showingWhatsNew && remote) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apk-whats-new-title"
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030716]/90 px-5 backdrop-blur-sm overscroll-contain touch-none"
      >
        <div className="w-full max-w-[368px] max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-gradient-to-b from-[#0E1E3F] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1A36]">
            <Image
              src={logoMark}
              alt=""
              width={38}
              height={38}
              className="h-9 w-9 object-contain"
            />
            <span className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#080E27] bg-[#14B87A] text-[#041810]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
          </div>

          <h2
            id="apk-whats-new-title"
            className="mt-4 font-[family-name:var(--font-poppins)] text-[20px] font-extrabold tracking-[-0.02em] text-white"
          >
            {t("updatedToVersion", {
              version: installedVersionName || remote.versionName,
            })}
          </h2>

          <ChangesList
            title={t("whatsNew")}
            changes={remote.changes}
            notes={remote.notes}
          />

          <button
            type="button"
            onClick={dismissWhatsNew}
            className="apk-watch-cta mt-5 flex min-h-[46px] w-full items-center justify-center rounded-[var(--apk-radius-sm)] px-4 text-[14.5px] font-extrabold transition-transform active:scale-[0.98] cursor-pointer"
          >
            {t("ok")}
          </button>
        </div>
      </div>
    );
  }

  // 2. Optional Update Prompt (can be dismissed with "Not now")
  if (!showingUpdatePrompt || !remote) return null;

  const isBusy =
    downloadState === "downloading" || downloadState === "installing";

  const dismissUpdate = () => {
    setDismissedVersionCode(remote.versionCode);
  };

  const buttonLabel =
    downloadState === "downloading"
      ? `${t("downloadingUpdate")} ${progress > 0 ? `${progress}%` : ""}`.trim()
      : downloadState === "installing"
        ? t("installingUpdate")
        : downloadState === "error" || downloadState === "permission"
          ? t("tryAgain")
          : t("updateNow");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-update-title"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) dismissUpdate();
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030716]/90 px-5 backdrop-blur-sm overscroll-contain touch-none"
    >
      <div className="w-full max-w-[368px] max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-gradient-to-b from-[#101C47] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
        {/* ArvlFlix Logo Badge */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1336]">
          <Image
            src={logoMark}
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
          />
        </div>

        <h2
          id="apk-update-title"
          className="mt-3.5 font-[family-name:var(--font-poppins)] text-[20px] font-extrabold tracking-[-0.02em] text-white"
        >
          {t("updateAvailable")}
        </h2>

        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#15255C] px-3 py-1 text-[11.5px] font-bold text-[#AFC8FF]">
          {installedVersionName ? (
            <span>
              v{installedVersionName} → v{remote.versionName}
            </span>
          ) : (
            <span>v{remote.versionName}</span>
          )}
        </div>

        <p className="mt-2.5 text-[12px] font-medium text-[#9EB0DC]">
          {t("updateRequiredDesc")}
        </p>

        {/* What's New Changelog Card */}
        <ChangesList
          title={t("whatsNew")}
          changes={remote.changes}
          notes={remote.notes}
        />

        {downloadState === "permission" && (
          <p className="mt-3 rounded-[var(--apk-radius-sm)] border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200">
            {statusMessage || t("updateInstallHint")}
          </p>
        )}

        {downloadState === "fallback" && (
          <p className="mt-3 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#122258]/70 px-3 py-2 text-xs font-medium text-[#C8D8FF]">
            {t("updateFallbackHint")}
          </p>
        )}

        {statusMessage && downloadState === "error" && (
          <p className="mt-3 rounded-[var(--apk-radius-sm)] border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200">
            {statusMessage}
          </p>
        )}

        {/* Update Action Buttons (Update now + Not now) */}
        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={startUpdate}
            className="apk-watch-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[var(--apk-radius-sm)] px-4 text-[14.5px] font-extrabold transition-transform active:scale-[0.98] disabled:opacity-75 cursor-pointer"
          >
            {isBusy ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent"
              />
            ) : (
              <DownloadIcon className="h-4 w-4" />
            )}
            <span className="tabular-nums">{buttonLabel}</span>
          </button>

          <button
            type="button"
            onClick={dismissUpdate}
            className="apk-neutral-btn flex min-h-[44px] w-full items-center justify-center rounded-[var(--apk-radius-sm)] px-4 text-[14px] font-bold transition-colors active:scale-[0.98] cursor-pointer"
          >
            {t("notNow")}
          </button>
        </div>
      </div>
    </div>
  );
}
