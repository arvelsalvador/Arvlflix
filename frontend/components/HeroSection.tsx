"use client";

import { FormEvent, RefObject, useEffect, useState } from "react";

export const HERO_GENRES = ["Action", "Comedy", "Drama", "Sci-Fi", "Horror"] as const;

const HERO_BACKGROUNDS = [
  "/images/background/hero-1.png",
  "/images/background/hero-2.png",
  "/images/background/hero-3.png",
] as const;

const SLIDESHOW_INTERVAL_MS = 5000;

interface HeroSectionProps {
  query: string;
  loading: boolean;
  activeGenre: string | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onSelectGenre: (genre: string) => void;
}

export default function HeroSection({
  query,
  loading,
  activeGenre,
  searchInputRef,
  onQueryChange,
  onSearchSubmit,
  onSelectGenre,
}: HeroSectionProps) {
  const [activeBgIndex, setActiveBgIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveBgIndex((prev) => (prev + 1) % HERO_BACKGROUNDS.length);
    }, SLIDESHOW_INTERVAL_MS);

    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 sm:pt-6 lg:pt-2 lg:pb-0">
      <div className="relative flex flex-col lg:flex-row lg:items-center min-h-[340px] lg:min-h-[400px]">
        {/* Left copy + search + genre pills */}
        <div className="relative z-20 w-full lg:w-[54%] max-w-xl py-4 sm:py-6 lg:pt-8 lg:pb-12">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#7D9BFF] mb-2.5">
            WELCOME TO
          </p>

          <h1 className="font-[family-name:var(--font-poppins)] text-6xl sm:text-7xl lg:text-[86px] font-bold tracking-[-0.02em] leading-[1.05] select-none">
            <span className="text-white">Arvl</span>
            <span className="text-[#4F8BFF]">Flix</span>
          </h1>

          <p className="mt-3.5 text-sm sm:text-base font-medium text-slate-300/90">
            by Marc Arvel L. Salvador
          </p>

          {/* Integrated Pill Search Bar */}
          <form
            onSubmit={onSearchSubmit}
            className="mt-7 flex items-center w-full max-w-[490px] rounded-full bg-[#131726]/90 backdrop-blur-md border border-white/[0.11] p-1.5 pl-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)] focus-within:border-[#3B82F6]/70 focus-within:ring-2 focus-within:ring-[#3B82F6]/25 transition"
          >
            <svg
              className="h-4 w-4 text-slate-400 shrink-0 mr-2.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>

            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search for a movie..."
              aria-label="Search for a movie"
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-400/80 focus:outline-none pr-2"
            />

            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] active:scale-[0.98] text-white text-sm font-semibold shadow-[0_4px_18px_rgba(47,107,255,0.45)] transition disabled:opacity-60 cursor-pointer shrink-0"
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </form>

          {/* Genre Filter Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {HERO_GENRES.map((genre) => {
              const isSelected = activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => onSelectGenre(genre)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    isSelected
                      ? "bg-[#2F6BFF] border border-[#5B8EFF] text-white shadow-[0_0_20px_rgba(47,107,255,0.45)] font-semibold"
                      : "bg-white/[0.05] border border-white/[0.1] text-slate-300 hover:bg-white/[0.12] hover:text-white"
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right portrait sized compactly and inset from the right edge so it sits balanced */}
        <div className="relative lg:absolute lg:right-0 lg:top-0 lg:bottom-0 lg:w-[50%] flex justify-center lg:justify-end items-start mt-6 lg:mt-0 lg:pr-28 xl:pr-40 h-[320px] sm:h-[380px] lg:h-auto pointer-events-none select-none">
          {/* Vibrant blue halo to the left of portrait + purple halo at bottom-right */}
          <div
            aria-hidden="true"
            className="absolute right-[38%] top-[12%] w-[260px] h-[260px] sm:w-[330px] sm:h-[330px] rounded-full bg-[#2563EB]/60 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="absolute right-[22%] bottom-[-2%] w-[220px] h-[220px] sm:w-[280px] sm:h-[280px] rounded-full bg-[#7C3AED]/55 blur-[95px]"
          />

          <div className="relative z-10 grid place-items-start w-[310px] sm:w-[370px] lg:w-[420px] xl:w-[450px]">
            {HERO_BACKGROUNDS.map((src, index) => {
              const isActive = index === activeBgIndex;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt="Marc Arvel L. Salvador"
                  aria-hidden={!isActive}
                  decoding="async"
                  className={`col-start-1 row-start-1 w-full h-auto max-w-none mt-2 sm:mt-2 lg:mt-4 [mask-image:linear-gradient(to_bottom,black_62%,transparent_92%)] drop-shadow-[0_24px_45px_rgba(0,0,0,0.65)] transition-all duration-1000 ease-in-out ${
                    isActive
                      ? "opacity-100 translate-y-0"
                      : "opacity-0 translate-y-2"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
