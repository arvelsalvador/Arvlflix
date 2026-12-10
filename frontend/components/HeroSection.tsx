"use client";

import { FormEvent, memo, RefObject, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Movie } from "@/types/movie";
import RatingBadge from "@/components/RatingBadge";
import InstallAppButton from "@/components/InstallAppButton";
import WatchHelpButton from "@/components/WatchHelpButton";

export const TRUST_POINTS = [
  {
    label: "100% free",
    hint: "no card needed",
    icon: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  },
  {
    label: "Free download",
    hint: "save for offline",
    icon: (
      <>
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
      </>
    ),
  },
  {
    label: "No sign-up",
    hint: "just press play",
    icon: (
      <>
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 9.9-1" />
      </>
    ),
  },
];

const HERO_IMAGE_SRC = "/Images/background/bg2-no-bg.webp";

interface HeroSectionProps {
  query: string;
  loading: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
}

function HeroSection({
  query,
  loading,
  searchInputRef,
  onQueryChange,
  onSearchSubmit,
}: HeroSectionProps) {
  const router = useRouter();
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [suggestionState, setSuggestionState] = useState<{
    query: string;
    items: Movie[];
  }>({ query: "", items: [] });
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmedQuery = query.trim();
  const isQueryReady = trimmedQuery.length >= 2;
  const suggestions =
    isQueryReady && suggestionState.query === trimmedQuery
      ? suggestionState.items
      : [];
  const suggestionsLoading =
    isQueryReady && suggestionState.query !== trimmedQuery;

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
    if (!isQueryReady) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}&suggest=1`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setSuggestionState({ query: trimmedQuery, items: [] });
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;
        const list: Movie[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.movies)
            ? data.movies
            : [];
        setSuggestionState({ query: trimmedQuery, items: list.slice(0, 6) });
        setActiveIndex(-1);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestionState({ query: trimmedQuery, items: [] });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isQueryReady, trimmedQuery]);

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
    <section className="tv-hero relative w-full max-w-[1540px] mx-auto px-4 sm:px-8 lg:px-14 xl:px-20 pt-5 pb-3 sm:pt-5 lg:pt-3 lg:pb-4 overflow-x-clip">
      <div className="absolute right-3 top-2 sm:right-6 sm:top-3 lg:right-14 xl:right-20 z-40">
        <WatchHelpButton
          variant="home"
          className="rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-md"
        />
      </div>
      <div className="relative flex flex-col lg:flex-row lg:items-center min-h-0 lg:min-h-[340px]">
        {/* Left copy + search + value strip (left-aligned beside portrait on mobile & desktop) */}
        <div className="relative z-30 w-full lg:w-[54%] max-w-2xl mx-auto lg:mx-0 flex flex-col items-start text-left py-1 sm:py-4 lg:pt-6 lg:pb-4">
          <div className="w-full min-h-[136px] sm:min-h-[176px] lg:min-h-0 flex flex-col justify-center items-start pr-[30vw] sm:pr-[28vw] lg:pr-0">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] backdrop-blur-md mb-2.5 sm:mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4F8BFF] shadow-[0_0_8px_#4F8BFF]" />
              <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#A8C5FF]">
                Welcome to
              </span>
            </div>

            <h1 className="tv-hero-title font-[family-name:var(--font-poppins)] text-[40px] sm:text-[64px] md:text-[76px] lg:text-[92px] xl:text-[96px] font-bold tracking-[-0.03em] leading-[1.02] select-none">
              <span className="text-white">Arvl</span>
              <span className="bg-gradient-to-r from-[#4F8BFF] via-[#6B9EFF] to-[#93B8FF] bg-clip-text text-transparent">
                Flix
              </span>
            </h1>
          </div>

          {/* Integrated Glass Pill Search Bar + Live Suggestions Dropdown */}
          <div ref={searchBoxRef} className="relative mt-5 sm:mt-7 w-full max-w-[196px] sm:max-w-[285px] md:max-w-[340px] lg:max-w-[600px]">
            <form
              onSubmit={(e) => {
                setDropdownOpen(false);
                onSearchSubmit(e);
              }}
              className="flex items-center w-full rounded-full bg-[#0A0F20]/95 sm:bg-[#0A0F20]/80 sm:backdrop-blur-2xl border border-white/[0.12] p-1 sm:p-1.5 pl-2.5 sm:pl-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_45px_rgba(0,0,0,0.5)] focus-within:border-[#4F8BFF]/70 focus-within:ring-2 focus-within:ring-[#2F6BFF]/25 transition-all duration-200"
            >
              <svg
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400 shrink-0 mr-1.5 sm:mr-2.5"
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
                role="combobox"
                data-no-outline="true"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  onQueryChange(e.target.value);
                  setActiveIndex(-1);
                  setDropdownOpen(true);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search movies..."
                aria-label="Search for a movie"
                aria-expanded={showDropdown}
                aria-controls="home-movie-suggestions"
                aria-autocomplete="list"
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-[15px] text-white placeholder:text-slate-400 outline-none focus:outline-none pr-1.5 sm:pr-2"
              />

              <button
                type="submit"
                disabled={loading}
                className="px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-[#2F6BFF] hover:bg-[#3B76FF] active:scale-[0.97] text-white text-[11px] sm:text-sm font-semibold shadow-[0_6px_22px_rgba(47,107,255,0.45)] transition-all duration-200 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {loading ? "Searching..." : "Search"}
              </button>
            </form>

            {showDropdown && (
              <div
                id="home-movie-suggestions"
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

          {/* Value strip: free, free download, no account */}
          <div className="mt-3.5 sm:mt-4 w-full max-w-[600px]">
            <div className="grid grid-cols-3 items-stretch rounded-full border border-white/[0.08] bg-[#0B1226]/90 sm:bg-white/[0.03] px-1 py-1.5 sm:backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              {TRUST_POINTS.map((point, index) => (
                <div
                  key={point.label}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-1.5 ${
                    index > 0 ? "border-l border-white/[0.08]" : ""
                  }`}
                >
                  <span className="grid h-5 w-5 sm:h-6 sm:w-6 shrink-0 place-items-center rounded-full bg-[#2F6BFF]/15 text-[#9AB8FF] ring-1 ring-inset ring-[#4F8BFF]/20">
                    <svg
                      className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {point.icon}
                    </svg>
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-[11px] sm:text-[12.5px] font-semibold text-white">
                      {point.label}
                    </span>
                    <span className="hidden sm:inline text-[10.5px] font-medium text-slate-400">
                      {point.hint}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 sm:mt-3 flex flex-wrap items-center justify-center lg:justify-between gap-2.5">
              <p className="text-center lg:text-left text-[11px] sm:text-[11.5px] font-medium tracking-wide text-slate-500">
                Sit back, relax — the movies are on us.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <InstallAppButton />
                <Link
                  href="/tv-app"
                  aria-label="Download ArvlFlix Android TV App (APK)"
                  title="Download ArvlFlix Android TV App (APK)"
                  className="group inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur-md shadow-[0_6px_20px_rgba(16,185,129,0.18)] transition-all duration-200 hover:border-emerald-300/60 hover:bg-emerald-500/25 hover:text-white active:scale-[0.98]"
                >
                  <svg
                    className="h-3.5 w-3.5 text-emerald-300 transition-transform duration-200 group-hover:scale-105"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2" y="4" width="20" height="14" rx="2" />
                    <path d="M8 20h8" />
                    <path d="M12 18v2" />
                  </svg>
                  <span>TV App</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Right portrait: stays in the background next to the title and scales boldly on mobile & desktop */}
        <div className="absolute -right-3 -top-3 sm:-right-2 sm:-top-2 lg:right-0 lg:top-0 z-10 w-[64vw] sm:w-[54vw] lg:w-[50%] flex justify-end items-start lg:pr-24 xl:pr-32 pointer-events-none select-none">
          {/* Vibrant blue halo behind portrait */}
          <div
            aria-hidden="true"
            className="absolute right-[6%] sm:right-[18%] lg:right-[38%] top-[4%] lg:top-[12%] w-[210px] h-[210px] sm:w-[290px] sm:h-[290px] lg:w-[330px] lg:h-[330px] rounded-full bg-[#2563EB]/55 blur-[75px] sm:blur-[100px]"
          />

          <div className="relative z-10 w-[clamp(225px,62vw,310px)] sm:w-[clamp(300px,48vw,400px)] md:w-[440px] lg:w-[520px] xl:w-[560px] pointer-events-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={HERO_IMAGE_SRC}
              alt="ArvlFlix"
              decoding="async"
              fetchPriority="high"
              style={{
                maskImage:
                  "linear-gradient(to bottom, #000 0%, #000 42%, rgba(0,0,0,0.85) 52%, rgba(0,0,0,0.55) 62%, rgba(0,0,0,0.22) 72%, rgba(0,0,0,0.06) 80%, transparent 88%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, #000 0%, #000 42%, rgba(0,0,0,0.85) 52%, rgba(0,0,0,0.55) 62%, rgba(0,0,0,0.22) 72%, rgba(0,0,0,0.06) 80%, transparent 88%)",
              }}
              className="w-full h-auto max-w-none -mt-2 sm:-mt-6 lg:-mt-8 pointer-events-none drop-shadow-[0_24px_45px_rgba(0,0,0,0.65)]"
            />
          </div>

          {/* Editorial tagline on the right side of the portrait */}
          <div
            aria-hidden="true"
            className="flex flex-col items-start absolute right-2 top-[18%] sm:right-6 sm:top-[22%] lg:right-16 xl:right-24 lg:top-[26%] z-20 pointer-events-none select-none"
          >
            <p className="text-[9px] sm:text-[11px] lg:text-xs xl:text-[13px] font-normal uppercase tracking-[0.22em] lg:tracking-[0.28em] leading-[1.85] lg:leading-[2] text-[#9BB8E8]/85 drop-shadow-[0_2px_8px_rgba(5,11,31,0.85)]">
              GREAT
              <br />
              STORIES
              <br />
              ALWAYS FIND
              <br />
              YOU HERE.
            </p>
            <span className="mt-2 sm:mt-3 lg:mt-4 block h-[1px] w-5 lg:w-7 bg-[#9BB8E8]/50" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default memo(HeroSection);
