"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import { useLowEndMode } from "@/lib/lowEndMode";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  BoltIcon,
  BookmarkIcon,
  BookOpenIcon,
  GlobeIcon,
  HomeIcon,
  MenuIcon,
  SearchIcon,
} from "./MobileIcons";
import MobileUpdatePrompt from "./MobileUpdatePrompt";

export type MobileTopTab = "home" | "movies" | "series" | "anime" | "sports" | "none";
export type MobileBottomTab = "home" | "instructions" | "saved" | "more" | "none";

interface MobileShellProps {
  children: ReactNode;
  showCategoryTabs?: boolean;
  activeTopTab?: MobileTopTab;
  activeBottomTab?: MobileBottomTab;
  hideHeader?: boolean;
  hideBottomNav?: boolean;
}

export default function MobileShell({
  children,
  showCategoryTabs = false,
  activeTopTab,
  activeBottomTab,
  hideHeader = false,
  hideBottomNav = false,
}: MobileShellProps) {
  const pathname = usePathname() || "/mobile";
  const { lang, toggleLang, t } = useMobileLang();
  const { savedItems } = useMobileSaved();
  const { lowEndMode, toggleLowEndMode } = useLowEndMode();
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  // Auto-lock mobile browser videos to landscape on fullscreen and restore on exit
  useEffect(() => {
    const handleFullscreenChange = () => {
      const orientation = window.screen?.orientation as
        | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
        | undefined;
      if (!orientation) return;

      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const isFullscreen = Boolean(
        document.fullscreenElement || doc.webkitFullscreenElement
      );

      const mobileApp = (
        window as Window & {
          ArvlFlixMobileApp?: {
            setFullscreenLandscape?: (enabled: boolean) => void;
          };
        }
      ).ArvlFlixMobileApp;
      mobileApp?.setFullscreenLandscape?.(isFullscreen);

      if (isFullscreen) {
        orientation.lock?.("landscape").catch(() => {});
      } else {
        try {
          orientation.unlock?.();
        } catch {
          // Ignore unsupported unlock
        }
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  const resolvedTopTab: MobileTopTab =
    activeTopTab ??
    (pathname.startsWith("/mobile/movies")
      ? "movies"
      : pathname.startsWith("/mobile/series")
        ? "series"
        : pathname.startsWith("/mobile/anime")
          ? "anime"
          : pathname.startsWith("/mobile/sports")
            ? "sports"
            : "home");

  const resolvedBottomTab: MobileBottomTab =
    activeBottomTab ??
    (pathname.startsWith("/mobile/instructions")
      ? "instructions"
      : pathname.startsWith("/mobile/saved")
        ? "saved"
        : pathname.startsWith("/mobile/more")
          ? "more"
          : pathname.startsWith("/mobile/search")
            ? "none"
            : "home");

  const topTabs: { id: Exclude<MobileTopTab, "none">; label: string; href: string }[] = [
    { id: "home", label: t("home"), href: "/mobile" },
    { id: "movies", label: t("movies"), href: "/mobile/movies" },
    { id: "series", label: t("series"), href: "/mobile/series" },
    { id: "anime", label: t("anime"), href: "/mobile/anime" },
    { id: "sports", label: t("sports"), href: "/mobile/sports" },
  ];

  const handleToggleLowEnd = () => {
    const nextState = !lowEndMode;
    toggleLowEndMode();
    setToastMsg(
      nextState ? `${t("lowEndMode")}: ON` : `${t("lowEndMode")}: OFF`
    );
  };

  const handleToggleLanguage = () => {
    const nextLang = lang === "en" ? "tl" : "en";
    toggleLang();
    setToastMsg(
      nextLang === "tl"
        ? "Naka-set ang wika sa Tagalog"
        : "Language set to English"
    );
  };

  return (
    <div className="apk-root flex min-h-dvh flex-col">
      <MobileUpdatePrompt />
      <div className="mx-auto flex w-full max-w-[540px] flex-1 flex-col">
        {!hideHeader && (
          <header className="sticky top-0 z-30 bg-[#070D28]/95 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 px-4">
            <div className="flex items-center justify-between gap-2.5">
              {/* Brand Emblem + Wordmark */}
              <Link
                href="/mobile"
                className="inline-flex items-center gap-2.5 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B82FF] rounded-xl"
                aria-label="ArvlFlix Home"
              >
                <Image
                  src={logoMark}
                  alt=""
                  width={40}
                  height={40}
                  priority
                  className="h-10 w-10 shrink-0 object-contain"
                />
                <span className="font-[family-name:var(--font-poppins)] text-[26px] font-extrabold tracking-[-0.03em] leading-none select-none">
                  <span className="text-white">Arvl</span>
                  <span className="apk-wordmark-flix">Flix</span>
                </span>
              </Link>

              {/* Top-right Action Icon Buttons: Low-End (Green when ON), Search, Globe */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLowEnd}
                  aria-pressed={lowEndMode}
                  aria-label={t("lowEndMode")}
                  title={t("lowEndModeDesc")}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-[15px] border transition-colors cursor-pointer ${
                    lowEndMode
                      ? "border-[#14B87A] bg-[#0A2D22] text-[#19CC88] shadow-[0_0_14px_rgba(20,184,122,0.34)]"
                      : "border-white/[0.14] bg-[#141C34]/90 text-[#E6EEFF] active:bg-[#1E294A]"
                  }`}
                >
                  <BoltIcon className="h-[19px] w-[19px]" />
                  {lowEndMode && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#19CC88] ring-2 ring-[#070D28]" />
                  )}
                </button>

                <Link
                  href="/mobile/search"
                  aria-label={t("search")}
                  className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/[0.14] bg-[#141C34]/90 text-[#E6EEFF] active:bg-[#1E294A] transition-colors"
                >
                  <SearchIcon className="h-[19px] w-[19px]" />
                </Link>

                <button
                  type="button"
                  onClick={handleToggleLanguage}
                  aria-label={`${t("language")} (${lang.toUpperCase()})`}
                  title={t("languageDesc")}
                  className="relative flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/[0.14] bg-[#141C34]/90 text-[#E6EEFF] active:bg-[#1E294A] transition-colors cursor-pointer"
                >
                  <GlobeIcon className="h-[19px] w-[19px]" />
                  {lang === "tl" && (
                    <span className="absolute -top-1 -right-1 rounded-full bg-[#3568FF] px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-white">
                      TL
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Compact Pill 5-Tab Bar (Home / Movies / Series / Anime / Sports) */}
            {showCategoryTabs && (
              <nav
                aria-label="Browse categories"
                className="apk-cat-dock mt-3 grid grid-cols-5 items-center gap-1 p-1.5"
              >
                {topTabs.map((tab) => {
                  const isActive = resolvedTopTab === tab.id;
                  return (
                    <Link
                      key={tab.id}
                      href={tab.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[38px] items-center justify-center px-1.5 text-[12.5px] leading-none tracking-tight whitespace-nowrap transition-all ${
                        isActive
                          ? "apk-cat-tab-active font-bold text-white"
                          : "apk-cat-tab font-semibold active:text-white"
                      }`}
                    >
                      {tab.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </header>
        )}

        {/* Toast notification */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-[72px] left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#4B82FF]/50 bg-[#0D1A4A] px-4 py-2 text-xs font-bold text-white shadow-xl whitespace-nowrap"
          >
            {toastMsg}
          </div>
        )}

        {/* Page Content */}
        <main
          className={`flex-1 px-4 pt-3 ${
            hideBottomNav
              ? "pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              : "pb-[calc(5.8rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar: Home | Guide | [Floating Center Logo -> Home] | Saved | More */}
      {!hideBottomNav && (
        <nav
          aria-label="Main app navigation"
          className="fixed bottom-0 inset-x-0 z-40"
        >
          <div className="apk-bottom-nav mx-auto max-w-[540px] pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1">
            <div className="grid grid-cols-5 items-end px-2">
              {/* 1. Home */}
              <Link
                href="/mobile"
                aria-current={resolvedBottomTab === "home" ? "page" : undefined}
                className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 pt-2 active:opacity-80 transition-opacity"
              >
                {resolvedBottomTab === "home" && (
                  <>
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                    />
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-glow pointer-events-none absolute inset-0"
                    />
                  </>
                )}
                <HomeIcon
                  className={`relative z-10 h-[22px] w-[22px] transition-colors ${
                    resolvedBottomTab === "home" ? "text-[#75A4FF]" : "text-[#8E9EC9]"
                  }`}
                />
                <span
                  className={`relative z-10 text-[11px] leading-none tracking-tight ${
                    resolvedBottomTab === "home"
                      ? "font-bold text-white"
                      : "font-semibold text-[#8E9EC9]"
                  }`}
                >
                  {t("home")}
                </span>
              </Link>

              {/* 2. Guide */}
              <Link
                href="/mobile/instructions"
                aria-current={resolvedBottomTab === "instructions" ? "page" : undefined}
                className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 pt-2 active:opacity-80 transition-opacity"
              >
                {resolvedBottomTab === "instructions" && (
                  <>
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                    />
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-glow pointer-events-none absolute inset-0"
                    />
                  </>
                )}
                <BookOpenIcon
                  className={`relative z-10 h-[22px] w-[22px] transition-colors ${
                    resolvedBottomTab === "instructions"
                      ? "text-[#75A4FF]"
                      : "text-[#8E9EC9]"
                  }`}
                />
                <span
                  className={`relative z-10 text-[11px] leading-none tracking-tight ${
                    resolvedBottomTab === "instructions"
                      ? "font-bold text-white"
                      : "font-semibold text-[#8E9EC9]"
                  }`}
                >
                  {t("instructions")}
                </span>
              </Link>

              {/* 3. Center Floating Circular ArvlFlix Logo Button -> Home */}
              <div className="flex items-center justify-center">
                <Link
                  href="/mobile"
                  aria-label="ArvlFlix Home"
                  className="apk-bottom-fab-ring -mt-7 mb-1 inline-flex items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="apk-bottom-fab-core flex h-[54px] w-[54px] items-center justify-center">
                    <Image
                      src={logoMark}
                      alt=""
                      width={36}
                      height={36}
                      priority
                      className="h-9 w-9 object-contain"
                    />
                  </span>
                </Link>
              </div>

              {/* 4. Saved */}
              <Link
                href="/mobile/saved"
                aria-current={resolvedBottomTab === "saved" ? "page" : undefined}
                className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 pt-2 active:opacity-80 transition-opacity"
              >
                {resolvedBottomTab === "saved" && (
                  <>
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                    />
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-glow pointer-events-none absolute inset-0"
                    />
                  </>
                )}
                <span className="relative z-10 inline-flex items-center justify-center">
                  <BookmarkIcon
                    className={`h-[22px] w-[22px] transition-colors ${
                      resolvedBottomTab === "saved" ? "text-[#75A4FF]" : "text-[#8E9EC9]"
                    }`}
                  />
                  {savedItems.length > 0 && resolvedBottomTab !== "saved" && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#3568FF] px-1 text-[9px] font-extrabold text-white">
                      {savedItems.length > 99 ? "99+" : savedItems.length}
                    </span>
                  )}
                </span>
                <span
                  className={`relative z-10 text-[11px] leading-none tracking-tight ${
                    resolvedBottomTab === "saved"
                      ? "font-bold text-white"
                      : "font-semibold text-[#8E9EC9]"
                  }`}
                >
                  {t("saved")}
                </span>
              </Link>

              {/* 5. More */}
              <Link
                href="/mobile/more"
                aria-current={resolvedBottomTab === "more" ? "page" : undefined}
                className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 pt-2 active:opacity-80 transition-opacity"
              >
                {resolvedBottomTab === "more" && (
                  <>
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                    />
                    <span
                      aria-hidden="true"
                      className="apk-bottom-active-glow pointer-events-none absolute inset-0"
                    />
                  </>
                )}
                <MenuIcon
                  className={`relative z-10 h-[22px] w-[22px] transition-colors ${
                    resolvedBottomTab === "more" ? "text-[#75A4FF]" : "text-[#8E9EC9]"
                  }`}
                />
                <span
                  className={`relative z-10 text-[11px] leading-none tracking-tight ${
                    resolvedBottomTab === "more"
                      ? "font-bold text-white"
                      : "font-semibold text-[#8E9EC9]"
                  }`}
                >
                  {t("more")}
                </span>
              </Link>
            </div>
          </div>
        </nav>
      )}
    </div>
  );
}
