"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import { useLowEndMode } from "@/lib/lowEndMode";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  BookmarkIcon,
  BookOpenIcon,
  GlobeIcon,
  HomeIcon,
  MenuIcon,
  SearchIcon,
} from "./MobileIcons";
import MobileUpdatePrompt from "./MobileUpdatePrompt";

const SEARCH_RETURN_KEY = "arvlflix_mobile_search_return";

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
  const router = useRouter();
  const { lang, setLang, t } = useMobileLang();
  const { savedItems } = useMobileSaved();
  const { lowEndMode, toggleLowEndMode } = useLowEndMode();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  // Prevent global body padding-bottom from stacking under MobileShell's bottom-nav padding
  useEffect(() => {
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "0px";
    return () => {
      document.body.style.paddingBottom = prev;
    };
  }, []);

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

  // Close language dropdown on outside click or Escape
  useEffect(() => {
    if (!langMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLangMenuOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [langMenuOpen]);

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
    toggleLowEndMode();
  };

  const handleSelectLanguage = (nextLang: "en" | "tl") => {
    setLang(nextLang);
    setLangMenuOpen(false);
  };

  const isSearchActive = pathname.startsWith("/mobile/search");

  const handleToggleSearch = () => {
    setLangMenuOpen(false);
    if (isSearchActive) {
      let returnTo = "/mobile";
      let hasStoredReturn = false;
      try {
        const stored = window.sessionStorage.getItem(SEARCH_RETURN_KEY);
        window.sessionStorage.removeItem(SEARCH_RETURN_KEY);
        if (
          stored &&
          stored.startsWith("/mobile") &&
          !stored.startsWith("/mobile/search")
        ) {
          returnTo = stored;
          hasStoredReturn = true;
        }
      } catch {
        // Ignore storage errors
      }
      if (hasStoredReturn && typeof window !== "undefined" && window.history.length > 1) {
        router.back();
      } else {
        router.replace(returnTo);
      }
      return;
    }

    try {
      const current = `${window.location.pathname}${window.location.search}`;
      if (current.startsWith("/mobile") && !current.startsWith("/mobile/search")) {
        window.sessionStorage.setItem(SEARCH_RETURN_KEY, current);
      }
    } catch {
      // Ignore storage errors
    }
    router.push("/mobile/search");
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
                className="inline-flex items-center gap-2.5 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B82FF] rounded-[var(--apk-radius-sm)]"
                aria-label="ArvlFlix Home"
              >
                <Image
                  src={logoMark}
                  alt=""
                  width={40}
                  height={40}
                  priority
                  className="h-9 w-9 shrink-0 object-contain min-[390px]:h-10 min-[390px]:w-10"
                />
                <span className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.03em] leading-none select-none min-[390px]:text-[26px]">
                  <span className="text-white">Arvl</span>
                  <span className="apk-wordmark-flix">Flix</span>
                </span>
              </Link>

              {/* Top-right Action Buttons: Lite (Green pill when ON), Search, Language Dropdown */}
              <div className="flex shrink-0 items-center gap-1.5 min-[390px]:gap-2">
                <button
                  type="button"
                  onClick={handleToggleLowEnd}
                  aria-pressed={lowEndMode}
                  aria-label={t("lowEndMode")}
                  title={t("lowEndModeDesc")}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-[var(--apk-radius-sm)] px-3.5 text-[13.5px] font-extrabold leading-none tracking-tight transition-all cursor-pointer ${
                    lowEndMode
                      ? "border-[1.7px] border-transparent bg-[#22E584] text-[#081024]"
                      : "apk-topbar-btn"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                    className="h-[16px] w-[16px] shrink-0"
                  >
                    <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
                  </svg>
                  <span>Boost</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSearch}
                  aria-pressed={isSearchActive}
                  aria-label={t("search")}
                  className={`flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] transition-all cursor-pointer ${
                    isSearchActive
                      ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                      : "apk-topbar-btn"
                  }`}
                >
                  <SearchIcon className="h-[19px] w-[19px]" />
                </button>

                <div ref={langMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setLangMenuOpen((open) => !open)}
                    aria-haspopup="menu"
                    aria-expanded={langMenuOpen}
                    aria-label={`${t("language")} (${lang.toUpperCase()})`}
                    title={t("languageDesc")}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-[var(--apk-radius-sm)] px-3 transition-all cursor-pointer ${
                      langMenuOpen
                        ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                        : "apk-topbar-btn"
                    }`}
                  >
                    <GlobeIcon className="h-[19px] w-[19px] shrink-0" />
                    <span className="text-[13px] font-bold leading-none tracking-wide">
                      {lang === "tl" ? "TL" : "EN"}
                    </span>
                  </button>

                  {langMenuOpen && (
                    <div
                      role="menu"
                      aria-label={t("language")}
                      className="apk-topbar-menu absolute right-0 top-[calc(100%+10px)] z-50 w-[164px] rounded-[var(--apk-radius-md)] p-1.5"
                    >
                      {(
                        [
                          { code: "en", label: "English" },
                          { code: "tl", label: "Filipino" },
                        ] as const
                      ).map((option) => {
                        const isSelected = lang === option.code;
                        return (
                          <button
                            key={option.code}
                            type="button"
                            role="menuitemradio"
                            aria-checked={isSelected}
                            onClick={() => handleSelectLanguage(option.code)}
                            className={`flex w-full items-center rounded-[var(--apk-radius-xs)] px-3.5 py-2.5 text-left text-[14px] leading-none transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-[#3568FF] font-bold text-white"
                                : "font-semibold text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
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

        {/* Page Content */}
        <main
          className={`flex-1 px-4 pt-3 ${
            hideBottomNav
              ? "pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              : "pb-[calc(5.2rem+env(safe-area-inset-bottom))]"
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
                  <span
                    aria-hidden="true"
                    className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                  />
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
                  <span
                    aria-hidden="true"
                    className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                  />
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
                  className="apk-bottom-fab-ring -mt-9 mb-1 inline-flex items-center justify-center active:scale-95 transition-transform"
                >
                  <span className="apk-bottom-fab-core flex h-[64px] w-[64px] items-center justify-center">
                    <Image
                      src={logoMark}
                      alt=""
                      width={44}
                      height={44}
                      priority
                      className="h-11 w-11 object-contain"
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
                  <span
                    aria-hidden="true"
                    className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                  />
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
                  <span
                    aria-hidden="true"
                    className="apk-bottom-active-bar absolute -top-1 left-1/2 h-[3.5px] w-9 -translate-x-1/2"
                  />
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
