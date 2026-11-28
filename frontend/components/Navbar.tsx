"use client";

import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";

export type NavTab = "home" | "movies" | "series" | "anime" | "mylist";

interface NavbarProps {
  activeTab: NavTab;
  myListCount: number;
  onSelectTab: (tab: NavTab) => void;
  onSearchIconClick: () => void;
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
  onSearchIconClick,
}: NavbarProps) {
  return (
    <header className="relative z-30 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5">
      <nav
        aria-label="Primary"
        className="flex items-center justify-between rounded-full bg-[#121626]/75 backdrop-blur-xl border border-white/[0.09] px-4 sm:px-6 py-2.5 shadow-[0_10px_35px_rgba(0,0,0,0.45)]"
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
        <div className="flex items-center gap-4 sm:gap-7">
          <div className="hidden md:flex items-center gap-7">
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
              onClick={onSearchIconClick}
              aria-label="Focus movie search"
              className="h-9 w-9 rounded-full bg-white/[0.07] border border-white/[0.09] flex items-center justify-center text-slate-300 hover:bg-white/[0.14] hover:text-white transition cursor-pointer"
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

      {/* Mobile tab bar */}
      <div className="flex md:hidden items-center justify-center gap-2 mt-3">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                isActive
                  ? "bg-white/[0.14] text-white border border-white/15"
                  : "bg-white/[0.04] text-slate-400 border border-white/[0.06] hover:text-white"
              }`}
            >
              {item.label}
              {item.id === "mylist" && myListCount > 0 ? ` (${myListCount})` : ""}
            </button>
          );
        })}
      </div>
    </header>
  );
}
