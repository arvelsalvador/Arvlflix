"use client";

import { FormEvent, RefObject, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Movie } from "@/types/movie";
import RatingBadge from "@/components/RatingBadge";

export const HERO_GENRES = [
  "Action",
  "Comedy",
  "Drama",
  "Sci-Fi",
  "Horror",
  "Thriller",
  "Romance",
  "Animation",
  "Adventure",
  "Crime",
] as const;

const GENRE_META: Record<string, { icon: string; activeClass: string }> = {
  Action: {
    icon: "💥",
    activeClass: "bg-orange-500/25 border-orange-400/70 text-orange-100 shadow-[0_0_16px_rgba(249,115,22,0.3)]",
  },
  Comedy: {
    icon: "😂",
    activeClass: "bg-amber-500/25 border-amber-400/70 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
  },
  Drama: {
    icon: "🎭",
    activeClass: "bg-purple-500/25 border-purple-400/70 text-purple-100 shadow-[0_0_16px_rgba(168,85,247,0.3)]",
  },
  "Sci-Fi": {
    icon: "🚀",
    activeClass: "bg-cyan-500/25 border-cyan-400/70 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.3)]",
  },
  Horror: {
    icon: "👻",
    activeClass: "bg-rose-500/25 border-rose-400/70 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.3)]",
  },
  Thriller: {
    icon: "🔪",
    activeClass: "bg-red-500/25 border-red-400/70 text-red-100 shadow-[0_0_16px_rgba(239,68,68,0.3)]",
  },
  Romance: {
    icon: "💘",
    activeClass: "bg-pink-500/25 border-pink-400/70 text-pink-100 shadow-[0_0_16px_rgba(236,72,153,0.3)]",
  },
  Animation: {
    icon: "🎨",
    activeClass: "bg-emerald-500/25 border-emerald-400/70 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.3)]",
  },
  Adventure: {
    icon: "🧭",
    activeClass: "bg-teal-500/25 border-teal-400/70 text-teal-100 shadow-[0_0_16px_rgba(20,184,166,0.3)]",
  },
  Crime: {
    icon: "🕵️",
    activeClass: "bg-indigo-500/25 border-indigo-400/70 text-indigo-100 shadow-[0_0_16px_rgba(99,102,241,0.3)]",
  },
};

const HERO_IMAGE_SRC = "/images/background/bg2-no-bg.png";

interface HeroSectionProps {
  query: string;
  loading: boolean;
  activeGenres: string[];
  filteredCount: number;
  filterLoading: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onToggleGenre: (genre: string) => void;
  onClearGenres: () => void;
}

export default function HeroSection({
  query,
  loading,
  activeGenres,
  filteredCount,
  filterLoading,
  searchInputRef,
  onQueryChange,
  onSearchSubmit,
  onToggleGenre,
  onClearGenres,
}: HeroSectionProps) {
  const router = useRouter();
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Debounced live movie suggestions as the user types
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSuggestionsLoading(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    setSuggestionsLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;
        const list: Movie[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.movies)
            ? data.movies
            : [];
        setSuggestions(list.slice(0, 2));
        setActiveIndex(-1);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSuggestionsLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const showDropdown =
    dropdownOpen &&
    query.trim().length >= 2 &&
    (suggestionsLoading || suggestions.length > 0);

  const handleSelectSuggestion = (movie: Movie) => {
    setDropdownOpen(false);
    router.push(`/movie/${movie.id}`);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      if (chosen) handleSelectSuggestion(chosen);
    }
  };

  return (
    <section className="relative w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-4 pb-2 sm:pt-5 lg:pt-3 lg:pb-4 overflow-x-clip">
      <div className="relative flex flex-col lg:flex-row lg:items-center min-h-[300px] lg:min-h-[340px]">
        {/* Left copy + search + genre pills (stacked & centered on mobile, left-aligned on desktop) */}
        <div className="relative z-30 w-full lg:w-[54%] max-w-2xl mx-auto lg:mx-0 flex flex-col items-center text-center lg:items-start lg:text-left py-3 sm:py-4 lg:pt-6 lg:pb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] backdrop-blur-md mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F8BFF] shadow-[0_0_8px_#4F8BFF]" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A8C5FF]">
              Welcome to
            </span>
          </div>

          <h1 className="font-[family-name:var(--font-poppins)] text-[52px] sm:text-[64px] md:text-[76px] lg:text-[92px] xl:text-[96px] font-bold tracking-[-0.03em] leading-[1.02] select-none">
            <span className="text-white">Arvl</span>
            <span className="bg-gradient-to-r from-[#4F8BFF] via-[#6B9EFF] to-[#93B8FF] bg-clip-text text-transparent">
              Flix
            </span>
          </h1>

          <p className="mt-3 text-xs xl:text-[13px] font-normal uppercase tracking-[0.28em] leading-[2] text-[#9BB8E8]/80">
            <span className="normal-case text-[#4F8BFF]">By:</span>{" "}
            Marc Arvel L. Salvador
          </p>

          {/* Integrated Glass Pill Search Bar + Live Suggestions Dropdown */}
          <div ref={searchBoxRef} className="relative mt-7 w-full max-w-[600px]">
            <form
              onSubmit={(e) => {
                setDropdownOpen(false);
                onSearchSubmit(e);
              }}
              className="flex items-center w-full rounded-full bg-[#0A0F20]/80 backdrop-blur-2xl border border-white/[0.12] p-1.5 pl-4.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_45px_rgba(0,0,0,0.5)] focus-within:border-[#4F8BFF]/70 focus-within:ring-2 focus-within:ring-[#2F6BFF]/25 transition-all duration-200"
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
                data-no-outline="true"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  onQueryChange(e.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search movies, genres, or years..."
                aria-label="Search for a movie"
                aria-expanded={showDropdown}
                aria-autocomplete="list"
                className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-slate-400 outline-none focus:outline-none pr-2"
              />

              <button
                type="submit"
                disabled={loading}
                className="px-5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#3B76FF] active:scale-[0.97] text-white text-xs sm:text-sm font-semibold shadow-[0_6px_22px_rgba(47,107,255,0.45)] transition-all duration-200 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {loading ? "Searching..." : "Search"}
              </button>
            </form>

            {showDropdown && (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl bg-[#0D1224]/98 backdrop-blur-xl border border-white/[0.12] shadow-[0_16px_45px_rgba(0,0,0,0.8)] overflow-hidden text-left"
              >
                {suggestionsLoading && suggestions.length === 0 ? (
                  <div className="p-1.5 space-y-1">
                    {Array.from({ length: 2 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-9 rounded-lg arvl-shimmer"
                      />
                    ))}
                  </div>
                ) : (
                  <ul className="p-1 space-y-0.5">
                    {suggestions.map((movie, idx) => {
                      const isActive = idx === activeIndex;
                      const thumb =
                        movie.medium_cover_image || movie.large_cover_image;
                      return (
                        <li
                          key={movie.id}
                          role="option"
                          aria-selected={isActive}
                        >
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => handleSelectSuggestion(movie)}
                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left transition cursor-pointer ${
                              isActive
                                ? "bg-[#2F6BFF]/20 border border-[#2F6BFF]/40"
                                : "border border-transparent hover:bg-white/[0.06]"
                            }`}
                          >
                            <div className="h-9 w-6 shrink-0 rounded overflow-hidden bg-[#151B30] border border-white/[0.08]">
                              {thumb && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={thumb}
                                  alt={movie.title_english}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {movie.title_english || movie.title}
                              </p>
                              <p className="text-[10px] text-slate-300 truncate">
                                {movie.genres?.[0] || "Movie"}
                                {movie.year > 0 ? ` · ${movie.year}` : ""}
                              </p>
                            </div>

                            <RatingBadge rating={movie.rating} size="sm" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Horizontally Scrollable Multi-Select Genre Filter Bar (aligned with search bar) */}
          <div className="mt-4 w-full max-w-[600px]">
            <div
              role="group"
              aria-label="Filter movies by genre"
              style={{
                maskImage:
                  "linear-gradient(to right, black 0%, black calc(100% - 64px), transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to right, black 0%, black calc(100% - 64px), transparent 100%)",
              }}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 pr-10 scroll-smooth"
            >
              {/* "All" reset chip */}
              <button
                type="button"
                aria-pressed={activeGenres.length === 0}
                onClick={onClearGenres}
                className={`shrink-0 px-[18px] py-2 rounded-full text-[13px] font-medium inline-flex items-center transition-all duration-200 cursor-pointer ${
                  activeGenres.length === 0
                    ? "bg-[#2F6BFF] border border-[#5B8EFF]/70 text-white shadow-[0_4px_18px_rgba(47,107,255,0.45)] font-semibold"
                    : "bg-white/[0.04] backdrop-blur-md border border-white/[0.09] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                }`}
              >
                All
              </button>

              {HERO_GENRES.map((genre) => {
                const isSelected = activeGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onToggleGenre(genre)}
                    className={`shrink-0 px-[18px] py-2 rounded-full text-[13px] font-medium inline-flex items-center transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "bg-[#2F6BFF] border border-[#5B8EFF]/70 text-white shadow-[0_4px_18px_rgba(47,107,255,0.45)] font-semibold"
                        : "bg-white/[0.04] backdrop-blur-md border border-white/[0.09] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>

            {/* Active Filter Status + Result Count + Clear All */}
            {activeGenres.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center justify-center lg:justify-start gap-2 text-sm text-slate-200">
                <span>
                  Showing:{" "}
                  <strong className="text-white font-semibold">
                    {activeGenres.join(" + ")}
                  </strong>
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-300">
                  {filterLoading
                    ? "Updating..."
                    : `${filteredCount} result${filteredCount === 1 ? "" : "s"}`}
                </span>
                <button
                  type="button"
                  onClick={onClearGenres}
                  className="ml-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.16] text-xs font-semibold text-white transition cursor-pointer"
                >
                  <span>Clear all</span>
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right portrait sized compactly and inset from the right edge so it sits balanced */}
        <div className="relative z-10 lg:absolute lg:right-0 lg:top-0 lg:w-[50%] flex justify-center lg:justify-end items-start mt-6 lg:mt-0 lg:pr-24 xl:pr-32 pointer-events-none select-none">
          {/* Vibrant blue halo behind portrait */}
          <div
            aria-hidden="true"
            className="absolute right-[38%] top-[12%] w-[260px] h-[260px] sm:w-[330px] sm:h-[330px] rounded-full bg-[#2563EB]/60 blur-[100px]"
          />

          <div className="relative z-10 w-[240px] sm:w-[320px] md:w-[380px] lg:w-[520px] xl:w-[560px] pointer-events-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={HERO_IMAGE_SRC}
              alt="Marc Arvel L. Salvador"
              decoding="async"
              style={{
                maskImage:
                  "linear-gradient(to bottom, #000 0%, #000 32%, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0.55) 48%, rgba(0,0,0,0.25) 56%, rgba(0,0,0,0.08) 63%, transparent 70%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, #000 0%, #000 32%, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0.55) 48%, rgba(0,0,0,0.25) 56%, rgba(0,0,0,0.08) 63%, transparent 70%)",
              }}
              className="w-full h-auto max-w-none -mt-4 sm:-mt-6 lg:-mt-8 pointer-events-none drop-shadow-[0_24px_45px_rgba(0,0,0,0.65)]"
            />
          </div>

          {/* Editorial tagline on the right side of the portrait */}
          <div
            aria-hidden="true"
            className="hidden lg:flex flex-col items-start absolute right-16 xl:right-24 top-[26%] z-20 pointer-events-none select-none"
          >
            <p className="text-xs xl:text-[13px] font-normal uppercase tracking-[0.28em] leading-[2] text-[#9BB8E8]/80">
              GREAT
              <br />
              STORIES
              <br />
              ALWAYS FIND
              <br />
              YOU HERE.
            </p>
            <span className="mt-4 block h-[1px] w-7 bg-[#9BB8E8]/45" />
          </div>
        </div>
      </div>
    </section>
  );
}
