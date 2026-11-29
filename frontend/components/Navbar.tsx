"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";
import SearchCommandOverlay from "@/components/SearchCommandOverlay";

export type NavTab = "home" | "movies" | "series" | "anime" | "mylist";

interface NavbarProps {
  activeTab: NavTab;
  myListCount: number;
  onSelectTab: (tab: NavTab) => void;
  onSearchIconClick?: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "movies", label: "Movies" },
  { id: "series", label: "Series" },
  { id: "anime", label: "Anime" },
  { id: "mylist", label: "My List" },
];

export default function Navbar({
  activeTab,
  myListCount,
  onSelectTab,
}: NavbarProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pointer-events-auto">
      <nav
        aria-label="Primary"
        className="flex items-center justify-between rounded-full bg-[#0E1324]/85 backdrop-blur-xl border border-white/[0.1] px-4 sm:px-6 py-2.5 shadow-[0_10px_35px_rgba(0,0,0,0.55)]"
      >
        {/* Brand lockup */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="flex items-center gap-2.5 cursor-pointer group focus:outline-none"
        >
          <Image
            src={logoMark}
            alt="ArvlFlix logo"
            width={26}
            height={26}
            priority
            className="h-6 w-6 sm:h-7 sm:w-7 object-contain transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-[family-name:var(--font-poppins)] text-base sm:text-lg font-bold tracking-tight">
            <span className="text-white">Arvl</span>
            <span className="text-[#4F8BFF]">Flix</span>
          </span>
        </button>

        {/* Right navigation + controls */}
        <div className="flex items-center gap-3 sm:gap-5 lg:gap-7">
          <div className="hidden md:flex items-center md:gap-4 lg:gap-7">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative text-sm transition-colors cursor-pointer flex items-center gap-1.5 rounded-full px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]/70 ${
                    isActive
                      ? "text-white font-semibold"
                      : "text-slate-400 hover:text-white font-medium"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === "mylist" && myListCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#2F6BFF]/25 border border-[#2F6BFF]/45 text-[10px] font-bold text-[#9AB5FF]">
                      {myListCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open quick search (Ctrl+K)"
              title="Quick search (Ctrl+K)"
              className="h-9 px-2.5 sm:px-3 rounded-full bg-white/[0.07] border border-white/[0.09] flex items-center justify-center gap-2 text-slate-300 hover:bg-white/[0.14] hover:text-white transition cursor-pointer"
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
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <kbd className="hidden sm:inline-flex items-center rounded bg-white/[0.08] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-400">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab("mylist")}
              aria-label="My List Profile"
              title="Arvel — My List"
              className="h-9 w-9 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-sm font-bold text-white shadow-[0_0_20px_rgba(99,102,241,0.45)] ring-1 ring-white/20 hover:brightness-110 transition cursor-pointer"
            >
              A
            </button>
          </div>
        </div>
      </nav>
      </div>
    </header>
    {/* Spacer reserving height for the fixed header */}
    <div className="h-[72px] sm:h-[78px]" aria-hidden="true" />

    {/* Mobile fixed bottom tab bar */}
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#0A0F20]/95 backdrop-blur-xl border-t border-white/[0.1] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.65)]"
    >
      <div className="grid grid-cols-5 items-center max-w-md mx-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition cursor-pointer ${
                isActive ? "text-[#4F8BFF]" : "text-slate-400 hover:text-slate-200"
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
                {item.id === "mylist" && (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                )}
                {item.id === "mylist" && myListCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#2F6BFF] text-[9px] font-bold text-white">
                    {myListCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-semibold tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>

    <SearchCommandOverlay
      isOpen={searchOpen}
      onClose={() => setSearchOpen(false)}
    />
    </>
  );
}
