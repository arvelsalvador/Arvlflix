"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppContext } from "@/lib/appContext";
import { useContinueWatching } from "@/lib/continueWatching";
import { useLowEndMode } from "@/lib/lowEndMode";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  BoltIcon,
  BookmarkIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InfoIcon,
  PlayIcon,
  SubtitlesIcon,
  TrashIcon,
} from "./MobileIcons";
import MobileShell from "./MobileShell";
import { useMobileAppUpdate } from "./MobileUpdatePrompt";

const AUTONEXT_STORAGE_KEY = "arvlflix_series_autonext";
const SUBTITLE_LANG_KEY = "arvlflix_tv_sub_lang";

const SUBTITLE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "tl", label: "Tagalog" },
  { code: "es", label: "Spanish" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "off", label: "Off" },
] as const;

export default function MobileMoreView() {
  const router = useRouter();
  const { lang, setLang, t } = useMobileLang();
  const appContext = useAppContext();
  const { lowEndMode, toggleLowEndMode } = useLowEndMode();
  const { items: continueItems, remove: removeContinue } = useContinueWatching();
  const { savedItems } = useMobileSaved();
  const appUpdate = useMobileAppUpdate();

  const [autoNext, setAutoNext] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      const stored = window.localStorage.getItem(AUTONEXT_STORAGE_KEY);
      return stored === null ? true : stored === "true";
    } catch {
      return true;
    }
  });
  const [subLang, setSubLang] = useState(() => {
    if (typeof window === "undefined") return "en";
    try {
      return window.localStorage.getItem(SUBTITLE_LANG_KEY) || "en";
    } catch {
      return "en";
    }
  });

  const toggleAutoNext = () => {
    const next = !autoNext;
    setAutoNext(next);
    try {
      window.localStorage.setItem(AUTONEXT_STORAGE_KEY, String(next));
    } catch {
      // Ignore
    }
  };

  const handleSelectSubLang = (code: string) => {
    setSubLang(code);
    try {
      window.localStorage.setItem(SUBTITLE_LANG_KEY, code);
    } catch {
      // Ignore
    }
  };

  const handleClearContinue = () => {
    continueItems.forEach((item) => removeContinue(item.key));
  };

  return (
    <MobileShell activeBottomTab="more">
      <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.02em] text-white">
        {t("settingsTitle")}
      </h1>

      {/* Brand Summary Card */}
      <section className="apk-hero-card mt-4 rounded-[20px] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-[family-name:var(--font-poppins)] text-[20px] font-extrabold tracking-tight">
              <span className="text-white">Arvl</span>
              <span className="text-[#4B7BFF]">Flix</span>
              <span className="ml-2 rounded-lg bg-[#2E6BFF] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white align-middle">
                APK
              </span>
            </p>
            <p className="mt-1 text-xs font-medium text-[#93A4CE]">
              {savedItems.length} {t("saved").toLowerCase()} · {continueItems.length}{" "}
              {t("watchHistory").toLowerCase()}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2E6BFF]/50 bg-[#12225A] text-[#4B82FF]">
            <BookmarkIcon filled className="h-5 w-5" />
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="apk-card mt-4 divide-y divide-[#1A2654] rounded-[20px]">
        {/* Language */}
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#4B82FF]">
              <GlobeIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">{t("language")}</p>
              <p className="text-[11.5px] text-[#8E9FC9]">{t("languageDesc")}</p>
            </div>
          </div>
          <div className="flex shrink-0 rounded-xl border border-[#27386E] bg-[#080F2A] p-0.5">
            {(["en", "tl"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`min-h-[34px] rounded-[9px] px-2.5 text-xs font-extrabold uppercase cursor-pointer ${
                  lang === code
                    ? "bg-[#2E6BFF] text-white"
                    : "text-[#93A4CE]"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* Low-End Device Mode */}
        <button
          type="button"
          onClick={toggleLowEndMode}
          role="switch"
          aria-checked={lowEndMode}
          className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B2E22] text-[#19CC88]">
              <BoltIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">{t("lowEndMode")}</p>
              <p className="text-[11.5px] text-[#8E9FC9]">{t("lowEndModeDesc")}</p>
            </div>
          </div>
          <span
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              lowEndMode ? "bg-[#14B87A]" : "bg-[#1D2B5B]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                lowEndMode ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </span>
        </button>

        {/* Auto-Next Episode */}
        <button
          type="button"
          onClick={toggleAutoNext}
          role="switch"
          aria-checked={autoNext}
          className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#19CC88]">
              <PlayIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">{t("autoNext")}</p>
              <p className="text-[11.5px] text-[#8E9FC9]">{t("autoNextDesc")}</p>
            </div>
          </div>
          <span
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              autoNext ? "bg-[#14B87A]" : "bg-[#1D2B5B]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                autoNext ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </span>
        </button>

        {/* Subtitle Language */}
        <div className="p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#4B82FF]">
              <SubtitlesIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">{t("subtitleLang")}</p>
              <p className="text-[11.5px] text-[#8E9FC9]">{t("subtitleLangDesc")}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SUBTITLE_OPTIONS.map((opt) => {
              const active = subLang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelectSubLang(opt.code)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-[10px] border px-3 text-xs font-bold cursor-pointer ${
                    active
                      ? "border-[#2E6BFF] bg-[#2E6BFF] text-white"
                      : "border-[#243468] bg-[#09112D] text-[#A6B6DF]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Utilities */}
      <section className="apk-card mt-4 divide-y divide-[#1A2654] rounded-[20px]">
        {appUpdate.isApk && (
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#4B82FF]">
                <DownloadIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">
                  {t("appUpdates")}
                  {appUpdate.installedVersionName && (
                    <span className="ml-1.5 text-[11px] font-semibold text-[#8E9FC9]">
                      v{appUpdate.installedVersionName}
                    </span>
                  )}
                </p>
                <p className="text-[11.5px] text-[#8E9FC9]">
                  {appUpdate.downloadState === "downloading"
                    ? `${t("downloadingUpdate")} ${appUpdate.progress > 0 ? `${appUpdate.progress}%` : ""}`
                    : appUpdate.downloadState === "installing"
                      ? t("installingUpdate")
                      : appUpdate.statusMessage
                        ? appUpdate.statusMessage
                        : appUpdate.hasUpdate && appUpdate.remote
                          ? `${t("updateAvailable")}: v${appUpdate.remote.versionName}`
                          : t("upToDate")}
                </p>
              </div>
            </div>

            {appUpdate.hasUpdate ? (
              <button
                type="button"
                disabled={
                  appUpdate.downloadState === "downloading" ||
                  appUpdate.downloadState === "installing"
                }
                onClick={appUpdate.startUpdate}
                className="min-h-[38px] shrink-0 rounded-xl bg-[#2E6BFF] px-3.5 text-xs font-extrabold text-white active:bg-[#2356D8] disabled:opacity-60 cursor-pointer"
              >
                {appUpdate.downloadState === "downloading"
                  ? `${appUpdate.progress}%`
                  : t("updateNow")}
              </button>
            ) : (
              <button
                type="button"
                disabled={appUpdate.checking}
                onClick={() => void appUpdate.checkForUpdate()}
                className="min-h-[38px] shrink-0 rounded-xl border border-[#27386E] bg-[#0D1638] px-3 text-xs font-bold text-[#C6D6FF] active:bg-[#162456] disabled:opacity-60 cursor-pointer"
              >
                {appUpdate.checking ? "..." : t("checkForUpdates")}
              </button>
            )}
          </div>
        )}

        {continueItems.length > 0 && (
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-red-300">
                <TrashIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">
                  {t("watchHistory")}
                </p>
                <p className="text-[11.5px] text-[#8E9FC9]">
                  {continueItems.length} item{continueItems.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearContinue}
              className="min-h-[38px] shrink-0 rounded-xl border border-red-400/35 bg-red-500/15 px-3 text-xs font-bold text-red-200 active:bg-red-500/30 cursor-pointer"
            >
              {t("clearHistory")}
            </button>
          </div>
        )}

        <div className="flex items-start gap-3 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#4B82FF]">
            <InfoIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-white">{t("serverGuide")}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#93A4CE]">
              {t("serverGuideDesc")}
            </p>
          </div>
        </div>

        {/* Allow returning to standard website when previewing /mobile in a normal browser */}
        {appContext === "browser" && (
          <button
            type="button"
            onClick={() => {
              try {
                window.localStorage.removeItem("arvlflix_app_context");
              } catch {
                // Ignore
              }
              router.push("/?app=browser");
            }}
            className="flex w-full items-center justify-between gap-3 p-4 text-left active:bg-white/[0.04] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111E4C] text-[#19CC88]">
                <ExternalLinkIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">
                  {t("openWebVersion")}
                </p>
                <p className="text-[11.5px] text-[#8E9FC9]">
                  {t("openWebVersionDesc")}
                </p>
              </div>
            </div>
          </button>
        )}
      </section>
    </MobileShell>
  );
}
