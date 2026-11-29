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
  const [scrolled, setScrolled] = useState(false);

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
      className={`fixed top-0 inset-x-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "bg-[#050814]/45 backdrop-blur-lg border-white/[0.1] shadow-[0_6px_24px_rgba(0,0,0,0.3)]"
          : "bg-[#050814]/12 backdrop-blur-sm border-white/[0.08]"
      }`}
    >
      <div className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20">
      <nav
        aria-label="Primary"
        className="flex items-center justify-between h-16 sm:h-[68px]"
      >
        {/* Left: Brand lockup */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="flex items-center gap-3 cursor-pointer group focus:outline-none"
        >
          <Image
            src={logoMark}
            alt="ArvlFlix logo"
            width={36}
            height={36}
            priority
            className="h-8 w-8 sm:h-9 sm:w-9 object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <span className="font-[family-name:var(--font-poppins)] text-xl sm:text-2xl font-bold tracking-tight">
            <span className="text-white">Arvl</span>
            <span className="bg-gradient-to-r from-[#4F8BFF] to-[#7BA6FF] bg-clip-text text-transparent">Flix</span>
          </span>
        </button>

        {/* Center: Minimal text navigation with bottom active bar */}
        <div className="hidden md:flex items-center h-full gap-7 lg:gap-10">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full inline-flex items-center gap-1.5 px-1 text-sm transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:text-white ${
                  isActive
                    ? "text-white font-semibold"
                    : "text-slate-200/85 hover:text-white font-medium"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "mylist" && myListCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#2F6BFF]/25 text-[10px] font-bold text-[#9AB8FF]">
                    {myListCount}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[2.5px] rounded-full bg-[#2F6BFF] shadow-[0_0_12px_rgba(47,107,255,0.8)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Minimal icons + profile avatar */}
        <div className="flex items-center gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open quick search (Ctrl+K)"
            title="Quick search (Ctrl+K)"
            className="p-1.5 text-slate-200 hover:text-white transition-colors duration-200 cursor-pointer"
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
            onClick={() => onSelectTab("mylist")}
            aria-label="My List"
            title="My List"
            className="relative p-1.5 text-slate-200 hover:text-white transition-colors duration-200 cursor-pointer"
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
              <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#2F6BFF]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("mylist")}
            aria-label="My List Profile"
            title="Arvel — My List"
            className="h-9 w-9 rounded-full bg-gradient-to-br from-[#2F6BFF] to-[#6366F1] flex items-center justify-center text-sm font-bold text-white ring-1 ring-white/20 hover:brightness-110 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            A
          </button>
        </div>
      </nav>
      </div>
    </header>
    {/* Spacer reserving height for the fixed header */}
    <div className="h-16 sm:h-[68px]" aria-hidden="true" />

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
