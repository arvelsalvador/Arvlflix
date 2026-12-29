"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import NavLinks from "@/components/nav-links";
import SavedListOverlay from "@/components/SavedListOverlay";
import SearchCommandOverlay from "@/components/SearchCommandOverlay";
import WatchHelpButton, {
  type WatchHelpVariant,
} from "@/components/WatchHelpButton";
import { useModalBackHistory } from "@/lib/historyNavigation";
import { useLowEndMode } from "@/lib/lowEndMode";
import { saveStoredDeviceMode, useDeviceType } from "@/lib/deviceDetection";
import { getUiVisibility, useAppContext } from "@/lib/appContext";

export type NavTab = "home" | "movies" | "series" | "anime" | "sports";

interface NavbarProps {
  activeTab: NavTab;
  myListCount: number;
  onSelectTab: (tab: NavTab) => void;
  onSearchIconClick?: () => void;
}

const NAV_ITEMS: { id: NavTab; href: string; label: string }[] = [
  { id: "home", href: "/", label: "Home" },
  { id: "movies", href: "/movies", label: "Movies" },
  { id: "series", href: "/series", label: "Series" },
  { id: "anime", href: "/anime", label: "Anime" },
  { id: "sports", href: "/sports", label: "Sports" },
];

function resolveNavHelpVariant(
  pathname: string | null,
  activeTab: NavTab
): WatchHelpVariant {
  if (pathname) {
    if (pathname.startsWith("/movie/")) return "movie";
    if (pathname.startsWith("/movies")) return "movies-catalog";
    if (pathname.startsWith("/series/")) return "series";
    if (pathname.startsWith("/series")) return "series-catalog";
    if (pathname.startsWith("/anime/")) return "anime";
    if (pathname.startsWith("/anime")) return "anime-catalog";
    if (pathname.startsWith("/sports")) return "sports-hub";
    if (pathname === "/") return "home";
  }

  switch (activeTab) {
    case "movies":
      return "movies-catalog";
    case "series":
      return "series-catalog";
    case "anime":
      return "anime-catalog";
    case "sports":
      return "sports-hub";
    default:
      return "home";
  }
}

export default function Navbar({
  activeTab,
  myListCount,
  onSelectTab,
}: NavbarProps) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [savedListOpen, setSavedListOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeSavedList = useCallback(() => setSavedListOpen(false), []);
  useModalBackHistory(searchOpen, closeSearch, "navSearchOverlay");
  useModalBackHistory(savedListOpen, closeSavedList, "navSavedOverlay");
  const { lowEndMode, toggleLowEndMode } = useLowEndMode();
  const deviceType = useDeviceType();
  const appContext = useAppContext();
  const { showTvModeButton } = getUiVisibility(appContext, deviceType);
  const helpVariant = resolveNavHelpVariant(pathname, activeTab);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <>
    <header
      style={{ viewTransitionName: "site-header" }}
      className={`tv-navbar fixed top-0 inset-x-0 z-40 border-b-[1.7px] border-[var(--arvl-outline-color)] transition-colors duration-200 ${
        scrolled
          ? "bg-[#060B1C]/95 sm:bg-[#050814]/45 sm:backdrop-blur-lg shadow-[0_6px_24px_rgba(0,0,0,0.3)]"
          : "bg-[#060B1C]/88 sm:bg-[#050814]/12 sm:backdrop-blur-sm"
      }`}
    >
      <div className="w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20">
      <div className="tv-navbar-row flex items-center justify-between h-14 sm:h-[68px]">
        {/* Left: Brand lockup */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="flex items-center gap-2 sm:gap-3 cursor-pointer group focus:outline-none"
        >
          <Image
            src={logoMark}
            alt="ArvlFlix logo"
            width={36}
            height={36}
            priority
            className="h-7 w-7 sm:h-9 sm:w-9 object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <span className="font-[family-name:var(--font-poppins)] text-lg sm:text-2xl font-bold tracking-tight">
            <span className="text-white">Arvl</span>
            <span className="bg-gradient-to-r from-[#4F8BFF] to-[#7BA6FF] bg-clip-text text-transparent">Flix</span>
          </span>
        </button>

        {/* Center: Minimal text navigation with bottom active bar */}
        <NavLinks activeTab={activeTab} onSelectTab={onSelectTab} />

        {/* Right: Minimal icons */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Full document load to static zero-framework TV Mode (shown only on detected TV browsers) */}
          {showTvModeButton && (
            <a
              href="/tv"
              onClick={() => saveStoredDeviceMode("tv")}
              aria-label="Open TV Mode"
              title="Switch to fast, remote-friendly TV Mode"
              className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330] px-2.5 py-1 text-[11px] font-semibold text-[#C7DAFF] hover:border-transparent hover:bg-[#3568FF] hover:text-white transition-colors duration-200 cursor-pointer"
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <path d="M8 20h8" />
                <path d="M12 18v2" />
              </svg>
              <span>TV Mode</span>
            </a>
          )}

          <WatchHelpButton key={helpVariant} variant={helpVariant} nav />

          <button
            type="button"
            onClick={toggleLowEndMode}
            aria-pressed={lowEndMode}
            aria-label={
              lowEndMode
                ? "Boost mode: ON (Low-end devices mode)"
                : "Boost mode: OFF (Low-end devices mode)"
            }
            title={
              lowEndMode
                ? "Boost (Low-end mode): ON — animations, blur, and polling reduced"
                : "Boost (Low-end mode): OFF — click to reduce animations, blur, and polling"
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] px-3 text-[13px] font-extrabold leading-none tracking-tight transition-all duration-200 cursor-pointer ${
              lowEndMode
                ? "border-transparent bg-[#22E584] text-[#081024] hover:brightness-105"
                : "border-[var(--arvl-outline-color)] bg-[#0A1330] text-slate-100 hover:border-transparent hover:bg-[#3568FF] hover:text-white"
            }`}
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
            <span>Boost</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open quick search (Ctrl+K)"
            title="Quick search (Ctrl+K)"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] transition-all duration-200 cursor-pointer border-[var(--arvl-outline-color)] bg-[#0A1330] text-slate-100 hover:border-transparent hover:bg-[#3568FF] hover:text-white"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setSavedListOpen(true)}
            aria-label="Saved Movies"
            title="Saved Movies"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] transition-all duration-200 cursor-pointer border-[var(--arvl-outline-color)] bg-[#0A1330] text-slate-100 hover:border-transparent hover:bg-[#3568FF] hover:text-white"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            {myListCount > 0 && (
              <span className="absolute -top-0.5 -right-1 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#3568FF] text-[9px] font-bold text-white">
                {myListCount}
              </span>
            )}
          </button>
        </div>
      </div>
      </div>
    </header>
    {/* Spacer reserving height for the fixed header */}
    <div className="tv-navbar-spacer h-14 sm:h-[68px]" aria-hidden="true" />

    {/* Mobile fixed bottom tab bar */}
    <nav
      aria-label="Mobile navigation"
      style={{ viewTransitionName: "site-bottom-nav" }}
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#080D1E]/[0.98] border-t-[1.7px] border-[var(--arvl-outline-color)] px-1.5 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(0,0,0,0.65)]"
    >
      <div className="grid grid-cols-5 items-center max-w-md mx-auto">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname !== null
              ? item.id === "home"
                ? pathname === "/"
                : pathname.startsWith(item.href)
              : activeTab === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch
              onClick={(e) => {
                if (item.id === "home" && pathname === "/") {
                  e.preventDefault();
                  onSelectTab(item.id);
                }
              }}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-[var(--arvl-radius-sm)] transition-colors active:scale-95 ${
                isActive ? "text-[#3568FF]" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="relative">
                {item.id === "home" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                )}
                {item.id === "movies" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M7 3v18M17 3v18M3 12h18M3 7.5h4M3 16.5h4M17 7.5h4M17 16.5h4" />
                  </svg>
                )}
                {item.id === "series" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="15" x="2" y="7" rx="2" ry="2" />
                    <polyline points="17 2 12 7 7 2" />
                  </svg>
                )}
                {item.id === "anime" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                )}
                {item.id === "sports" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                    <path d="M4 22h16" />
                    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                  </svg>
                )}
              </span>
              <span className="text-[10px] font-semibold tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>

    <SearchCommandOverlay
      isOpen={searchOpen}
      onClose={() => setSearchOpen(false)}
      historyStateKey="navSearchOverlay"
    />
    <SavedListOverlay
      isOpen={savedListOpen}
      onClose={() => setSavedListOpen(false)}
    />
    </>
  );
}
