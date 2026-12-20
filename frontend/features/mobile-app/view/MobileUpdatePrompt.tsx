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
}

type UpdateDownloadState =
  | "idle"
  | "downloading"
  | "installing"
  | "permission"
  | "fallback"
  | "error";

const DISMISS_SESSION_KEY = "arvlflix_update_dismissed_v1";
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
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(DISMISS_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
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
    const onOpenModal = () => setDismissed(false);
    window.addEventListener("arvlflix-open-update-modal", onOpenModal);
    return () => {
      window.removeEventListener("arvlflix-update-state", onNativeUpdateState);
      window.removeEventListener("arvlflix-open-update-modal", onOpenModal);
    };
  }, [isApk]);

  const hasUpdate = Boolean(
    isApk && remote && remote.versionCode > installedVersionCode
  );

  const startUpdate = useCallback(() => {
    if (!remote?.apkUrl) return;
    writeStoredNumber(PENDING_WHATS_NEW_KEY, remote.versionCode);
    setDismissed(false);
    window.dispatchEvent(new Event("arvlflix-open-update-modal"));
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
      // Fallback for older APK builds (<= v1.0.2) that use WebView DownloadManager
      setDownloadState("fallback");
      setProgress(100);
      setStatusMessage("");
      const a = document.createElement("a");
      a.href = versionedUrl;
      a.download = "ArvlFlix-Phone.apk";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }, [remote]);

  const dismissPrompt = useCallback(() => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissWhatsNew = useCallback(() => {
    setShowWhatsNew(false);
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
    dismissed,
    showWhatsNew,
    downloadState,
    progress,
    statusMessage,
    checkForUpdate,
    startUpdate,
    dismissPrompt,
    dismissWhatsNew,
  };
}

function StepDot({ status }: { status: "done" | "active" | "pending" | "warn" }) {
  if (status === "done") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#14B87A] text-[#041810]">
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    );
  }
  if (status === "active") {
    return (
      <span
        aria-hidden="true"
        className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[#4B82FF] border-t-transparent"
      />
    );
  }
  if (status === "warn") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/20 text-[11px] font-black text-[#F5B724]">
        !
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="h-5 w-5 shrink-0 rounded-full border border-white/20 bg-white/[0.04]"
    />
  );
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
    <div className="mt-4 rounded-[16px] border border-white/[0.09] bg-[#070E28]/85 p-3.5 text-left">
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
    dismissed,
    showWhatsNew,
    installedVersionName,
    remote,
    downloadState,
    progress,
    statusMessage,
    startUpdate,
    dismissPrompt,
    dismissWhatsNew,
  } = useMobileAppUpdate();

  // 1. Post-update "What's New" popup (shown once right after upgrading)
  if (showWhatsNew && !hasUpdate && remote) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apk-whats-new-title"
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm"
      >
        <div className="w-full max-w-[368px] rounded-[24px] border border-[#14B87A]/45 bg-gradient-to-b from-[#0E1E3F] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#14B87A]/50 bg-[#0A1A36] shadow-[0_8px_28px_rgba(20,184,122,0.28)]">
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
            className="apk-watch-cta mt-5 flex min-h-[46px] w-full items-center justify-center rounded-[15px] px-4 text-[14.5px] font-extrabold transition-transform active:scale-[0.98] cursor-pointer"
          >
            {t("gotIt")}
          </button>
        </div>
      </div>
    );
  }

  // 2. Update Available & Step-by-Step Install Progress Modal
  if (!hasUpdate || dismissed || !remote) return null;

  const isInstallingFlow =
    downloadState === "downloading" ||
    downloadState === "installing" ||
    downloadState === "permission" ||
    downloadState === "fallback";
  const isBusy =
    downloadState === "downloading" || downloadState === "installing";

  const step1Status: "done" | "active" | "pending" =
    downloadState === "downloading" ? "active" : "done";
  const step2Status: "done" | "active" | "pending" =
    downloadState === "downloading" ? "pending" : "done";
  const step3Status: "done" | "active" | "pending" | "warn" =
    downloadState === "downloading"
      ? "pending"
      : downloadState === "permission"
        ? "warn"
        : "active";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-update-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm"
    >
      <div className="w-full max-w-[368px] max-h-[88dvh] overflow-y-auto rounded-[24px] border border-[#3555A8]/60 bg-gradient-to-b from-[#101C47] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
        {/* ArvlFlix Logo Badge */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#4B82FF]/45 bg-[#0A1336] shadow-[0_8px_28px_rgba(53,104,255,0.38)]">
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
          {isInstallingFlow ? t("downloadingUpdate").replace("...", "") : t("updateAvailable")}
        </h2>

        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#4B82FF]/40 bg-[#15255C] px-3 py-1 text-[11.5px] font-bold text-[#AFC8FF]">
          {installedVersionName ? (
            <span>
              v{installedVersionName} → v{remote.versionName}
            </span>
          ) : (
            <span>v{remote.versionName}</span>
          )}
        </div>

        {/* Step-by-Step Install Loading View (shown after clicking Update now) */}
        {isInstallingFlow ? (
          <div className="mt-4 rounded-[16px] border border-[#2C458A]/60 bg-[#070E28]/90 p-3.5 text-left">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#DCE6FF]">
                {downloadState === "installing"
                  ? t("installingUpdate")
                  : downloadState === "permission"
                    ? t("updateStepInstall")
                    : t("downloadingUpdate")}
              </span>
              <span className="tabular-nums text-[#7EA6FF]">
                {downloadState === "downloading" ? `${progress}%` : "100%"}
              </span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#131F48]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3568FF] to-[#19CC88] transition-all duration-200"
                style={{
                  width: `${
                    downloadState === "downloading"
                      ? Math.max(8, progress)
                      : 100
                  }%`,
                }}
              />
            </div>

            {/* 3-Step Checklist */}
            <div className="mt-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5 text-[12.5px] font-semibold text-white">
                <StepDot status={step1Status} />
                <span>{t("updateStepDownload")}</span>
              </div>
              <div
                className={`flex items-center gap-2.5 text-[12.5px] font-semibold ${
                  step2Status === "pending" ? "text-[#7A8BB5]" : "text-white"
                }`}
              >
                <StepDot status={step2Status} />
                <span>{t("updateStepVerify")}</span>
              </div>
              <div
                className={`flex items-center gap-2.5 text-[12.5px] font-semibold ${
                  step3Status === "pending" ? "text-[#7A8BB5]" : "text-white"
                }`}
              >
                <StepDot status={step3Status} />
                <span>{t("updateStepInstall")}</span>
              </div>
            </div>

            <p
              className={`mt-3 rounded-xl px-2.5 py-2 text-[11.5px] leading-relaxed ${
                downloadState === "permission"
                  ? "bg-amber-500/15 font-semibold text-amber-200"
                  : "bg-white/[0.04] text-[#9EB0DC]"
              }`}
            >
              {downloadState === "permission"
                ? statusMessage || t("updateInstallHint")
                : downloadState === "fallback"
                  ? t("updateFallbackHint")
                  : t("updateInstallHint")}
            </p>
          </div>
        ) : null}

        {/* What's New Changelog Card */}
        <ChangesList
          title={t("whatsNew")}
          changes={remote.changes}
          notes={remote.notes}
        />

        {statusMessage && downloadState === "error" && (
          <p className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200">
            {statusMessage}
          </p>
        )}

        {/* Action Buttons */}
        <div className="mt-4 flex flex-col gap-2">
          {!isBusy && (
            <button
              type="button"
              onClick={startUpdate}
              className="apk-watch-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[15px] px-4 text-[14.5px] font-extrabold transition-transform active:scale-[0.98] cursor-pointer"
            >
              <DownloadIcon className="h-4 w-4" />
              <span>
                {downloadState === "error" || downloadState === "permission"
                  ? t("tryAgain")
                  : t("updateNow")}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={dismissPrompt}
            className="flex min-h-[42px] w-full items-center justify-center rounded-[14px] border border-white/[0.1] bg-white/[0.04] text-[13px] font-bold text-[#9DB0DB] active:bg-white/[0.08] disabled:opacity-45 cursor-pointer"
          >
            {t("later")}
          </button>
        </div>
      </div>
    </div>
  );
}
