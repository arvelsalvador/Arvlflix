"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import { useContinueWatching } from "@/lib/continueWatching";
import { useLowEndMode } from "@/lib/lowEndMode";
import { useMobileLang, type MobileLang } from "../model/mobileI18n";
import { getMobileWatchHref } from "../model/mobileTypes";
import {
  BackIcon,
  BellIcon,
  BoltIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GlobeIcon,
  HdIcon,
  InfoIcon,
  PlayIcon,
  RefreshIcon,
  TrashIcon,
} from "./MobileIcons";
import MobileShell from "./MobileShell";
import { useMobileAppUpdate } from "./MobileUpdatePrompt";

const AUTONEXT_STORAGE_KEY = "arvlflix_series_autonext";
const VIDEO_QUALITY_KEY = "arvlflix_video_quality";
const DOWNLOADS_PREF_KEY = "arvlflix_downloads_pref";
const NOTIFICATIONS_KEY = "arvlflix_notifications_enabled";

const VIDEO_QUALITY_OPTIONS = ["Auto", "1080p", "720p", "480p"] as const;
const DOWNLOAD_PREF_OPTIONS = [
  { id: "wifi", en: "Wi-Fi only", tl: "Wi-Fi lang" },
  { id: "any", en: "Any network", tl: "Kahit anong network" },
] as const;

type PickerType = "language" | "quality" | "downloads" | "continue" | "about" | null;

function readLocal(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function estimateStorageLabel(): string {
  if (typeof window === "undefined") return "0 KB";
  try {
    let bytes = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || "";
      const v = window.localStorage.getItem(k) || "";
      bytes += (k.length + v.length) * 2;
    }
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i) || "";
      const v = window.sessionStorage.getItem(k) || "";
      bytes += (k.length + v.length) * 2;
    }
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  } catch {
    return "0 KB";
  }
}

function ToggleSwitch({ checked }: { checked: boolean }) {
  return (
    <span
      className={`relative inline-flex h-[30px] w-[52px] shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[#3568FF]" : "bg-[#1B2752]"
      }`}
    >
      <span
        className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[26px]" : "translate-x-[4px]"
        }`}
      />
    </span>
  );
}

export default function MobileMoreView() {
  const router = useRouter();
  const { lang, setLang, t } = useMobileLang();
  const { lowEndMode, toggleLowEndMode } = useLowEndMode();
  const { items: continueItems, remove: removeContinue } = useContinueWatching();
  const appUpdate = useMobileAppUpdate();

  const [activeModal, setActiveModal] = useState<PickerType>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [manualChecking, setManualChecking] = useState(false);
  const [cacheSize, setCacheSize] = useState<string>(() => estimateStorageLabel());

  const [autoNext, setAutoNext] = useState(() => readLocal(AUTONEXT_STORAGE_KEY, "true") === "true");
  const [videoQuality, setVideoQuality] = useState(() => readLocal(VIDEO_QUALITY_KEY, "Auto"));
  const [downloadPref, setDownloadPref] = useState(() => readLocal(DOWNLOADS_PREF_KEY, "wifi"));
  const [notificationsOn, setNotificationsOn] = useState(
    () => readLocal(NOTIFICATIONS_KEY, "true") === "true"
  );

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  // Lock background scroll while any settings sheet or About modal is open
  useEffect(() => {
    if (!activeModal) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, [activeModal]);

  const toggleAutoNext = () => {
    const next = !autoNext;
    setAutoNext(next);
    try {
      window.localStorage.setItem(AUTONEXT_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleNotifications = () => {
    const next = !notificationsOn;
    setNotificationsOn(next);
    try {
      window.localStorage.setItem(NOTIFICATIONS_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectQuality = (q: string) => {
    setVideoQuality(q);
    try {
      window.localStorage.setItem(VIDEO_QUALITY_KEY, q);
    } catch {
      // Ignore storage errors
    }
    setActiveModal(null);
  };

  const handleSelectDownloadPref = (id: string) => {
    setDownloadPref(id);
    try {
      window.localStorage.setItem(DOWNLOADS_PREF_KEY, id);
    } catch {
      // Ignore storage errors
    }
    setActiveModal(null);
  };

  const handleSelectLang = (nextLang: MobileLang) => {
    setLang(nextLang);
    setActiveModal(null);
  };

  const handleClearCacheAndData = () => {
    try {
      window.sessionStorage.clear();
      const preserveKeys = new Set([
        "arvlflix_tv_ui_lang",
        "arvlflix_last_seen_apk_version_v1",
      ]);
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && !preserveKeys.has(k)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
    continueItems.forEach((item) => removeContinue(item.key));
    setCacheSize(estimateStorageLabel());
    setToastMsg(lang === "tl" ? "Nabura na ang cache at data" : "Cache & data cleared");
  };

  const handleCheckUpdates = async () => {
    if (appUpdate.hasUpdate) {
      appUpdate.startUpdate();
      return;
    }
    setManualChecking(true);
    try {
      if (appUpdate.isApk) {
        await appUpdate.checkForUpdate();
      }
      const res = await fetch(`/downloads/phone-app-version.json?t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = res.ok
        ? ((await res.json()) as { versionCode?: number; versionName?: string })
        : null;
      if (
        appUpdate.isApk &&
        data?.versionCode &&
        data.versionCode > appUpdate.installedVersionCode
      ) {
        setToastMsg(
          lang === "tl"
            ? `May bagong update: v${data.versionName || ""}`
            : `Update available: v${data.versionName || ""}`
        );
      } else {
        setToastMsg(
          lang === "tl"
            ? `Nasa pinakabagong bersyon ka na (v${data?.versionName || versionDisplay})`
            : `You're up to date (v${data?.versionName || versionDisplay})`
        );
      }
    } catch {
      setToastMsg(
        lang === "tl"
          ? "Hindi masuri ang update ngayon"
          : "Could not check for updates right now"
      );
    } finally {
      setManualChecking(false);
    }
  };

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/mobile");
    }
  };

  const handleOpenOfficialWebsite = () => {
    try {
      window.localStorage.removeItem("arvlflix_app_context");
    } catch {
      // Ignore storage errors
    }
    router.push("/?app=browser");
  };

  const downloadPrefLabel =
    DOWNLOAD_PREF_OPTIONS.find((opt) => opt.id === downloadPref)?.[lang] ??
    DOWNLOAD_PREF_OPTIONS[0][lang];

  const versionDisplay = appUpdate.installedVersionName || "1.0.4";

  return (
    <MobileShell hideHeader activeBottomTab="more">
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 z-50 -translate-x-1/2 rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0D1A4A] px-4 py-2 text-xs font-bold text-white shadow-xl whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}

      <div className="pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        {/* Top Bar: Back Button + Settings */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t("back")}
            className="apk-glass-icon-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] active:scale-95 transition-transform cursor-pointer"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <h1 className="font-[family-name:var(--font-poppins)] text-[24px] font-extrabold tracking-[-0.02em] text-white">
            {t("settingsTitle")}
          </h1>
        </div>

        {/* Very Top Card: About ArvlFlix (opens About Us window) */}
        <button
          type="button"
          onClick={() => setActiveModal("about")}
          className="mt-5 flex w-full items-center gap-3.5 rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-gradient-to-r from-[#132258]/80 via-[#0E1940]/90 to-[#0A112C]/95 p-4 text-left active:scale-[0.99] transition-transform cursor-pointer"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1336]">
            <Image
              src={logoMark}
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 object-contain"
            />
          </span>

          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold leading-tight text-white">
              About ArvlFlix
            </p>
            <p className="mt-1 text-[12.5px] leading-snug text-[#94A5CE]">
              {lang === "tl"
                ? "Alamin ang higit pa tungkol sa ArvlFlix"
                : "Movies, Series, Anime & Live Sports"}
            </p>
          </div>

          <span className="shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#14255E]/75 px-4 py-2 text-[13px] font-bold text-white">
            {lang === "tl" ? "Tungkol" : "About Us"}
          </span>
        </button>

        {/* Separate Updates Bar (before Preferences / Language) */}
        <p className="mt-6 mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7D8FB8]">
          {lang === "tl" ? "MGA UPDATE" : "UPDATES"}
        </p>
        <section className="overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#09102A]/88 divide-y divide-[#18244D]">
          <button
            type="button"
            disabled={
              manualChecking ||
              appUpdate.checking ||
              appUpdate.downloadState === "downloading" ||
              appUpdate.downloadState === "installing"
            }
            onClick={() => void handleCheckUpdates()}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] disabled:opacity-70 cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                {appUpdate.hasUpdate ? (
                  <DownloadIcon className="h-[19px] w-[19px]" />
                ) : (
                  <RefreshIcon
                    className={`h-[19px] w-[19px] ${
                      manualChecking || appUpdate.checking ? "animate-spin" : ""
                    }`}
                  />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-white">
                  {appUpdate.hasUpdate
                    ? t("updateAvailable")
                    : lang === "tl"
                      ? "Suriin ang update"
                      : "Check updates"}
                </p>
                <p className="truncate text-[12px] text-[#8E9FC9]">
                  {appUpdate.downloadState === "downloading"
                    ? `${t("downloadingUpdate")} ${appUpdate.progress > 0 ? `${appUpdate.progress}%` : ""}`
                    : appUpdate.downloadState === "installing"
                      ? t("installingUpdate")
                      : appUpdate.hasUpdate && appUpdate.remote
                        ? `v${versionDisplay} → v${appUpdate.remote.versionName}`
                        : `Version ${versionDisplay} · ${t("upToDate")}`}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] px-3.5 py-1.5 text-[12px] font-bold ${
                appUpdate.hasUpdate
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#C6D6FF]"
              }`}
            >
              {manualChecking || appUpdate.checking
                ? "..."
                : appUpdate.hasUpdate
                  ? t("updateNow")
                  : t("checkForUpdates")}
            </span>
          </button>
        </section>

        {/* Section 1: PREFERENCES */}
        <p className="mt-6 mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7D8FB8]">
          {lang === "tl" ? "MGA PREFERENSYA" : "PREFERENCES"}
        </p>
        <section className="overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#09102A]/88 divide-y divide-[#18244D]">
          {/* 1. Language */}
          <button
            type="button"
            onClick={() => setActiveModal("language")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <GlobeIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Wika" : "Language"}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-[#8E9FC9]">
              <span>{lang === "tl" ? "Tagalog" : "English"}</span>
              <ChevronRightIcon className="h-4 w-4 text-[#7386B5]" />
            </div>
          </button>

          {/* 2. Low-End Device Mode */}
          <button
            type="button"
            onClick={toggleLowEndMode}
            role="switch"
            aria-checked={lowEndMode}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <BoltIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {t("lowEndMode")}
              </span>
            </div>
            <ToggleSwitch checked={lowEndMode} />
          </button>

          {/* 3. Video quality */}
          <button
            type="button"
            onClick={() => setActiveModal("quality")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <HdIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Kalidad ng Video" : "Video quality"}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-[#8E9FC9]">
              <span>{videoQuality}</span>
              <ChevronRightIcon className="h-4 w-4 text-[#7386B5]" />
            </div>
          </button>

          {/* 4. Auto-Next */}
          <button
            type="button"
            onClick={toggleAutoNext}
            role="switch"
            aria-checked={autoNext}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <PlayIcon className="h-4 w-4" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Auto-Next" : "Auto-Next"}
              </span>
            </div>
            <ToggleSwitch checked={autoNext} />
          </button>

          {/* 5. Downloads */}
          <button
            type="button"
            onClick={() => setActiveModal("downloads")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <DownloadIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Mga Download" : "Downloads"}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-[#8E9FC9]">
              <span>{downloadPrefLabel}</span>
              <ChevronRightIcon className="h-4 w-4 text-[#7386B5]" />
            </div>
          </button>

          {/* 6. Notifications */}
          <button
            type="button"
            onClick={toggleNotifications}
            role="switch"
            aria-checked={notificationsOn}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <BellIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Mga Notification" : "Notifications"}
              </span>
            </div>
            <ToggleSwitch checked={notificationsOn} />
          </button>
        </section>

        {/* Section 2: GENERAL */}
        <p className="mt-6 mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7D8FB8]">
          {lang === "tl" ? "PANGKALAHATAN" : "GENERAL"}
        </p>
        <section className="overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#09102A]/88 divide-y divide-[#18244D]">
          {/* 1. Continue Watching */}
          <button
            type="button"
            onClick={() => setActiveModal("continue")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <ClockIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {t("watchHistory")}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-[#8E9FC9]">
              <span>
                {continueItems.length > 0
                  ? `${continueItems.length}`
                  : lang === "tl"
                    ? "Wala"
                    : "Empty"}
              </span>
              <ChevronRightIcon className="h-4 w-4 text-[#7386B5]" />
            </div>
          </button>

          {/* 2. Clear cache & data */}
          <button
            type="button"
            onClick={handleClearCacheAndData}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <TrashIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Burahin ang cache at data" : "Clear cache & data"}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-[#8E9FC9]">
              <span>{cacheSize}</span>
              <ChevronRightIcon className="h-4 w-4 text-[#7386B5]" />
            </div>
          </button>

          {/* 3. Streaming tips */}
          <Link
            href="/mobile/instructions"
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <InfoIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {t("serverGuide")}
              </span>
            </div>
            <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#7386B5]" />
          </Link>

          {/* 4. Open official website */}
          <button
            type="button"
            onClick={handleOpenOfficialWebsite}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
                <ExternalLinkIcon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[15px] font-bold text-white">
                {lang === "tl" ? "Buksan ang opisyal na website" : "Open official website"}
              </span>
            </div>
            <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#7386B5]" />
          </button>
        </section>

        {/* Version Footer */}
        <p className="mt-6 text-center text-[12.5px] font-medium text-[#6F80AA]">
          ArvlFlix · Version {versionDisplay}
        </p>
      </div>

      {/* Modal Window: About Us */}
      {activeModal === "about" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-arvlflix-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm overscroll-contain touch-none"
        >
          <div className="relative w-full max-w-[372px] max-h-[85dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-gradient-to-b from-[#101C47] to-[#080E27] p-5 text-center shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
              className="apk-icon-btn absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-[var(--apk-radius-sm)] cursor-pointer"
            >
              <CloseIcon className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1336]">
              <Image
                src={logoMark}
                alt=""
                width={38}
                height={38}
                className="h-9 w-9 object-contain"
              />
            </div>

            <h2
              id="about-arvlflix-title"
              className="mt-3.5 font-[family-name:var(--font-poppins)] text-[21px] font-extrabold tracking-[-0.02em] text-white"
            >
              About ArvlFlix
            </h2>

            <span className="mt-1.5 inline-flex items-center rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#15255C] px-3 py-1 text-[11px] font-bold text-[#AFC8FF]">
              Version {versionDisplay}
            </span>

            <p className="mt-3.5 text-[13px] leading-relaxed text-[#CBD8F5]">
              {lang === "tl"
                ? "Ang ArvlFlix ay ginawa para sa mabilis, malinis, at tuloy-tuloy na panonood ng Pelikula, Serye, Anime, at Live Sports sa iyong telepono at TV."
                : "ArvlFlix is built for fast, clean, and seamless streaming of Movies, Series, Anime, and Live Sports right on your phone and TV."}
            </p>

            <div className="mt-4 space-y-2 rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#070E28]/85 p-3.5 text-left text-[12px] leading-relaxed text-[#B8C7EA]">
              <p>
                <strong className="text-white">Multi-Server Playback:</strong>{" "}
                {lang === "tl"
                  ? "Agad na paglipat sa pagitan ng BingeAPI, VidPro, EmbedWave, at VidLink."
                  : "Instant switching between BingeAPI, VidPro, EmbedWave, and VidLink."}
              </p>
              <p>
                <strong className="text-white">Offline Downloads:</strong>{" "}
                {lang === "tl"
                  ? "Mag-save ng pelikula gamit ang Magnet o .torrent sa telepono."
                  : "Save movies directly via Magnet or .torrent for offline viewing."}
              </p>
              <p>
                <strong className="text-white">Built for Every Device:</strong>{" "}
                {lang === "tl"
                  ? "May Low-End Device Mode at dedikadong Phone at TV app."
                  : "Includes Low-End Device Mode plus dedicated Phone & TV apps."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="apk-watch-cta mt-4 flex min-h-[46px] w-full items-center justify-center rounded-[var(--apk-radius-sm)] px-4 text-[14.5px] font-extrabold active:scale-[0.98] transition-transform cursor-pointer"
            >
              {t("ok")}
            </button>
          </div>
        </div>
      )}

      {/* Modal Sheet: Language Picker */}
      {activeModal === "language" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm overscroll-contain touch-none"
        >
          <div className="w-full max-w-[340px] rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1230] p-4 shadow-2xl">
            <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
              {t("language")}
            </h2>
            <div className="mt-3 space-y-2">
              {(
                [
                  { code: "en", label: "English" },
                  { code: "tl", label: "Tagalog" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelectLang(opt.code)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-sm font-bold cursor-pointer ${
                    lang === opt.code
                      ? "border-transparent bg-[#3568FF] text-white"
                      : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {lang === opt.code && (
                    <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Sheet: Video Quality Picker */}
      {activeModal === "quality" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm overscroll-contain touch-none"
        >
          <div className="w-full max-w-[340px] rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1230] p-4 shadow-2xl">
            <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
              {lang === "tl" ? "Kalidad ng Video" : "Video quality"}
            </h2>
            <div className="mt-3 space-y-2">
              {VIDEO_QUALITY_OPTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSelectQuality(q)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-sm font-bold cursor-pointer ${
                    videoQuality === q
                      ? "border-transparent bg-[#3568FF] text-white"
                      : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)]"
                  }`}
                >
                  <span>{q}</span>
                  {videoQuality === q && (
                    <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Sheet: Downloads Preference Picker */}
      {activeModal === "downloads" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm overscroll-contain touch-none"
        >
          <div className="w-full max-w-[340px] rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1230] p-4 shadow-2xl">
            <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
              {lang === "tl" ? "Mga Download" : "Downloads"}
            </h2>
            <div className="mt-3 space-y-2">
              {DOWNLOAD_PREF_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectDownloadPref(opt.id)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-sm font-bold cursor-pointer ${
                    downloadPref === opt.id
                      ? "border-transparent bg-[#3568FF] text-white"
                      : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)]"
                  }`}
                >
                  <span>{opt[lang]}</span>
                  {downloadPref === opt.id && (
                    <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Window: Continue Watching */}
      {activeModal === "continue" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#030716]/85 px-5 backdrop-blur-sm overscroll-contain touch-none"
        >
          <div className="w-full max-w-[368px] max-h-[82dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1230] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
                {t("watchHistory")}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="apk-icon-btn flex h-8 w-8 items-center justify-center rounded-[var(--apk-radius-xs)] cursor-pointer"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            {continueItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8E9FC9]">
                {lang === "tl"
                  ? "Wala pang napanood kamakailan."
                  : "No recently watched titles yet."}
              </p>
            ) : (
              <>
                <div className="mt-3 space-y-2">
                  {continueItems.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E173B] px-3 py-2.5"
                    >
                      <Link
                        href={getMobileWatchHref(item.kind, item.id, {
                          autoplay: true,
                        })}
                        onClick={() => setActiveModal(null)}
                        className="min-w-0 flex-1"
                      >
                        <p className="truncate text-[13.5px] font-bold text-white">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#8E9FC9]">
                          {item.kind.toUpperCase()}
                          {item.subtitle ? ` · ${item.subtitle}` : ""}
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeContinue(item.key)}
                        aria-label={`Remove ${item.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--apk-radius-xs)] border border-red-400/25 bg-red-500/10 text-red-300 cursor-pointer"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    continueItems.forEach((item) => removeContinue(item.key));
                    setActiveModal(null);
                  }}
                  className="mt-3 flex min-h-[42px] w-full items-center justify-center rounded-[var(--apk-radius-sm)] border border-red-400/35 bg-red-500/15 text-xs font-bold text-red-200 cursor-pointer"
                >
                  {t("clearHistory")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </MobileShell>
  );
}
