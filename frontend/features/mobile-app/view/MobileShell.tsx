"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLowEndMode } from "@/lib/lowEndMode";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  BoltIcon,
  BookmarkIcon,
  GlobeIcon,
  HomeIcon,
  MenuIcon,
  SearchIcon,
  TrophyIcon,
} from "./MobileIcons";

export type MobileTopTab = "home" | "series" | "anime" | "sports" | "none";
export type MobileBottomTab = "home" | "sports" | "saved" | "more" | "none";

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

  const resolvedTopTab: MobileTopTab =
    activeTopTab ??
    (pathname.startsWith("/mobile/series")
      ? "series"
      : pathname.startsWith("/mobile/anime")
        ? "anime"
        : pathname.startsWith("/mobile/sports")
          ? "sports"
          : pathname.startsWith("/mobile/movies")
            ? "none"
            : "home");

  const resolvedBottomTab: MobileBottomTab =
    activeBottomTab ??
    (pathname.startsWith("/mobile/sports")
      ? "sports"
      : pathname.startsWith("/mobile/saved")
        ? "saved"
        : pathname.startsWith("/mobile/more")
          ? "more"
          : pathname.startsWith("/mobile/search")
            ? "none"
            : "home");

  const topTabs: { id: Exclude<MobileTopTab, "none">; label: string; href: string }[] = [
    { id: "home", label: t("home"), href: "/mobile" },
    { id: "series", label: t("series"), href: "/mobile/series" },
    { id: "anime", label: t("anime"), href: "/mobile/anime" },
    { id: "sports", label: t("sports"), href: "/mobile/sports" },
  ];

  const bottomTabs: { id: Exclude<MobileBottomTab, "none">; label: string; href: string }[] = [
    { id: "home", label: t("home"), href: "/mobile" },
    { id: "sports", label: t("sports"), href: "/mobile/sports" },
    { id: "saved", label: t("saved"), href: "/mobile/saved" },
    { id: "more", label: t("more"), href: "/mobile/more" },
  ];

  const handleToggleLowEnd = () => {
    const nextState = !lowEndMode;
    toggleLowEndMode();
    setToastMsg(
      nextState
        ? `${t("lowEndMode")}: ON`
        : `${t("lowEndMode")}: OFF`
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
      <div className="mx-auto flex w-full max-w-[540px] flex-1 flex-col">
        {!hideHeader && (
          <header className="sticky top-0 z-30 bg-[#070E2E]/95 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 px-4 border-b border-white/[0.04]">
            <div className="flex items-center justify-between gap-2.5">
              {/* Brand Wordmark */}
              <Link
                href="/mobile"
                className="inline-flex items-center py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B82FF] rounded-lg"
                aria-label="ArvlFlix Home"
              >
                <span className="font-[family-name:var(--font-poppins)] text-[26px] font-extrabold tracking-[-0.03em] leading-none select-none">
                  <span className="text-white">Arvl</span>
                  <span className="text-[#4B7BFF]">Flix</span>
                </span>
              </Link>

              {/* Top-right Action Icon Buttons: Low-End, Search, Globe */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLowEnd}
                  aria-pressed={lowEndMode}
                  aria-label={t("lowEndMode")}
                  title={t("lowEndModeDesc")}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-[13px] border transition-colors cursor-pointer ${
                    lowEndMode
                      ? "border-[#F5B724] bg-[#2D2510] text-[#F5B724] shadow-[0_0_14px_rgba(245,183,36,0.28)]"
                      : "apk-icon-btn"
                  }`}
                >
                  <BoltIcon className="h-[19px] w-[19px]" />
                  {lowEndMode && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#F5B724] ring-2 ring-[#070E2E]" />
                  )}
                </button>

                <Link
                  href="/mobile/search"
                  aria-label={t("search")}
                  className="apk-icon-btn flex h-11 w-11 items-center justify-center rounded-[13px]"
                >
                  <SearchIcon className="h-[19px] w-[19px]" />
                </Link>

                <button
                  type="button"
                  onClick={handleToggleLanguage}
                  aria-label={`${t("language")} (${lang.toUpperCase()})`}
                  title={t("languageDesc")}
                  className="apk-icon-btn relative flex h-11 w-11 items-center justify-center rounded-[13px] cursor-pointer"
                >
                  <GlobeIcon className="h-[19px] w-[19px]" />
                  {lang === "tl" && (
                    <span className="absolute -top-1 -right-1 rounded-full bg-[#2E6BFF] px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-white">
                      TL
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Category Tab Strip (Home / Series / Anime / Sports) */}
            {showCategoryTabs && (
              <nav
                aria-label="Browse categories"
                className="mt-3 grid grid-cols-4 items-center gap-1.5 pb-0.5"
              >
                {topTabs.map((tab) => {
                  const isActive = resolvedTopTab === tab.id;
                  return (
                    <Link
                      key={tab.id}
                      href={tab.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`inline-flex min-h-[44px] items-center justify-center rounded-[14px] px-2 text-[14.5px] transition-colors ${
                        isActive
                          ? "border-2 border-white bg-[#2E6BFF] font-bold text-white shadow-[0_6px_18px_rgba(46,107,255,0.38)]"
                          : "border-2 border-transparent font-semibold text-[#9EADD4] active:text-white"
                      }`}
                    >
                      <span className="truncate">{tab.label}</span>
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
              : "pb-[calc(5.5rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar (4 tabs: Home, Sports, Saved, More) */}
      {!hideBottomNav && (
        <nav
          aria-label="Main app navigation"
          className="apk-bottom-nav fixed bottom-0 inset-x-0 z-40 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-2"
        >
          <div className="mx-auto grid max-w-[540px] grid-cols-4 items-center px-2">
            {bottomTabs.map((tab) => {
              const isActive = resolvedBottomTab === tab.id;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className="flex min-h-[52px] flex-col items-center justify-center gap-1 active:opacity-80 transition-opacity"
                >
                  <span
                    className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                      isActive
                        ? "bg-[#2E6BFF] text-white shadow-[0_4px_14px_rgba(46,107,255,0.45)]"
                        : "bg-transparent text-[#8F9FC9]"
                    }`}
                  >
                    {tab.id === "home" && <HomeIcon className="h-[20px] w-[20px]" />}
                    {tab.id === "sports" && <TrophyIcon className="h-[20px] w-[20px]" />}
                    {tab.id === "saved" && (
                      <>
                        <BookmarkIcon
                          filled={isActive}
                          className="h-[19px] w-[19px]"
                        />
                        {savedItems.length > 0 && !isActive && (
                          <span className="absolute top-0.5 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2E6BFF] px-1 text-[9px] font-extrabold text-white">
                            {savedItems.length > 99 ? "99+" : savedItems.length}
                          </span>
                        )}
                      </>
                    )}
                    {tab.id === "more" && <MenuIcon className="h-[20px] w-[20px]" />}
                  </span>
                  <span
                    className={`text-[11px] leading-none tracking-tight ${
                      isActive
                        ? "font-bold text-white"
                        : "font-medium text-[#8F9FC9]"
                    }`}
                  >
                    {tab.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
