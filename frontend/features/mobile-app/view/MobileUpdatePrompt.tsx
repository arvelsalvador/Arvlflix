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
}

interface MobileAppBridgeApi {
  isMobileApk?: () => boolean;
  getVersionCode?: () => number;
  getVersionName?: () => string;
  downloadAndInstallUpdate?: (apkUrl: string) => void;
}

type UpdateDownloadState = "idle" | "downloading" | "installing" | "permission" | "error";

const DISMISS_SESSION_KEY = "arvlflix_update_dismissed_v1";

function getBridge(): MobileAppBridgeApi | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as Window & { ArvlFlixMobileApp?: MobileAppBridgeApi })
    .ArvlFlixMobileApp;
  return bridge?.isMobileApk?.() ? bridge : null;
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

  return {
    isApk,
    installedVersionCode,
    installedVersionName,
    remote,
    hasUpdate,
    checking,
    dismissed,
    downloadState,
    progress,
    statusMessage,
    checkForUpdate,
    startUpdate,
    dismissPrompt,
  };
}

export default function MobileUpdatePrompt() {
  const { t } = useMobileLang();
  const {
    hasUpdate,
    dismissed,
    installedVersionName,
    remote,
    downloadState,
    progress,
    statusMessage,
    startUpdate,
    dismissPrompt,
  } = useMobileAppUpdate();

  if (!hasUpdate || dismissed || !remote) return null;

  const isBusy =
    downloadState === "downloading" || downloadState === "installing";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-update-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm"
    >
      <div className="w-full max-w-[360px] rounded-[24px] border border-[#3555A8]/60 bg-gradient-to-b from-[#101C47] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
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
          className="mt-4 font-[family-name:var(--font-poppins)] text-[20px] font-extrabold tracking-[-0.02em] text-white"
        >
          {t("updateAvailable")}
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

        {remote.notes && (
          <p className="mt-3 text-[13px] leading-relaxed text-[#B6C5E8]">
            {remote.notes}
          </p>
        )}

        {/* Download Progress */}
        {isBusy && (
          <div className="mt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#131F48]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3568FF] to-[#6B9BFF] transition-all duration-200"
                style={{
                  width: `${
                    downloadState === "installing"
                      ? 100
                      : Math.max(8, progress)
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 text-xs font-bold text-[#95B6FF]">
              {downloadState === "installing"
                ? t("installingUpdate")
                : `${t("downloadingUpdate")} ${progress > 0 ? `${progress}%` : ""}`}
            </p>
          </div>
        )}

        {statusMessage && (downloadState === "error" || downloadState === "permission") && (
          <p
            className={`mt-3 text-xs font-semibold ${
              downloadState === "error" ? "text-red-300" : "text-amber-300"
            }`}
          >
            {statusMessage}
          </p>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={startUpdate}
            className="apk-watch-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[15px] px-4 text-[14.5px] font-extrabold transition-transform active:scale-[0.98] disabled:opacity-70 cursor-pointer"
          >
            <DownloadIcon className="h-4 w-4" />
            <span>
              {downloadState === "downloading"
                ? `${progress > 0 ? `${progress}%` : t("downloadingUpdate")}`
                : downloadState === "installing"
                  ? t("installingUpdate")
                  : t("updateNow")}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={dismissPrompt}
            className="flex min-h-[42px] w-full items-center justify-center rounded-[14px] border border-white/[0.1] bg-white/[0.04] text-[13px] font-bold text-[#9DB0DB] active:bg-white/[0.08] disabled:opacity-50 cursor-pointer"
          >
            {t("later")}
          </button>
        </div>
      </div>
    </div>
  );
}
