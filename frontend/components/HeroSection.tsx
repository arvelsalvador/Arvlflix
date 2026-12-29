"use client";

import { FormEvent, memo, RefObject, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import { SEARCH_SUGGESTIONS_CONFIG } from "@/lib/searchSuggestionsConfig";
import RatingBadge from "@/components/RatingBadge";
import InstallAppButton from "@/components/InstallAppButton";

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

const HERO_IMAGE_SRC = "/Images/background/bg2-no-bg.png";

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
    items: SearchSuggestion[];
    error: string | null;
  }>({ query: "", items: [], error: null });
  const requestSeqRef = useRef(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmedQuery = query.trim();
  const isQueryReady =
    trimmedQuery.length >= SEARCH_SUGGESTIONS_CONFIG.minQueryLength;
  const suggestions =
    isQueryReady && suggestionState.query === trimmedQuery
      ? suggestionState.items
      : [];
  const suggestionsError =
    isQueryReady && suggestionState.query === trimmedQuery
      ? suggestionState.error
      : null;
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

  // Debounced live suggestions across movies, series, and anime
  useEffect(() => {
    if (!isQueryReady) return;

    const controller = new AbortController();
    const requestSeq = ++requestSeqRef.current;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmedQuery)}&limit=${SEARCH_SUGGESTIONS_CONFIG.maxSuggestions}`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }
        if (!res.ok) {
          setSuggestionState({
            query: trimmedQuery,
            items: [],
            error: "Could not load suggestions.",
          });
          return;
        }
        const data = await res.json().catch(() => null);
        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }
        const list: SearchSuggestion[] = Array.isArray(data?.suggestions)
          ? data.suggestions.slice(0, SEARCH_SUGGESTIONS_CONFIG.maxSuggestions)
          : [];
        setSuggestionState({ query: trimmedQuery, items: list, error: null });
        setActiveIndex(-1);
      } catch {
        if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
          setSuggestionState({
            query: trimmedQuery,
            items: [],
            error: "Could not load suggestions.",
          });
        }
      }
    }, SEARCH_SUGGESTIONS_CONFIG.debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isQueryReady, trimmedQuery]);

  const showDropdown = dropdownOpen && isQueryReady;

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setDropdownOpen(false);
    router.push(item.href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && showDropdown) {
      e.preventDefault();
      setDropdownOpen(false);
      return;
    }
    if (!showDropdown || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      if (chosen) handleSelectSuggestion(chosen);
    }
  };

  return (
    <section className="tv-hero relative w-full max-w-[1540px] mx-auto px-4 sm:px-8 lg:px-14 xl:px-20 pt-5 pb-3 sm:pt-5 lg:pt-3 lg:pb-4 overflow-x-clip">
      <div className="relative flex flex-col lg:flex-row lg:items-center min-h-0 lg:min-h-[340px]">
        {/* Left copy + search + value strip (left-aligned beside portrait on mobile & desktop) */}
        <div className="relative z-30 w-full lg:w-[54%] max-w-2xl mx-auto lg:mx-0 flex flex-col items-start text-left py-1 sm:py-4 lg:pt-6 lg:pb-4">
          <div className="w-full min-h-[136px] sm:min-h-[176px] lg:min-h-0 flex flex-col justify-center items-start pr-[30vw] sm:pr-[28vw] lg:pr-0">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0F1B4A]/40 mb-2.5 sm:mb-3">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#B7C7F5]">
                Welcome to
              </span>
            </div>

            <h1 className="tv-hero-title font-[family-name:var(--font-poppins)] text-[40px] sm:text-[64px] md:text-[76px] lg:text-[92px] xl:text-[96px] font-bold tracking-[-0.03em] leading-[1.02] select-none">
              <span className="text-white">Arvl</span>
              <span className="bg-gradient-to-r from-[#4F8BFF] via-[#6B9EFF] to-[#93B8FF] bg-clip-text text-transparent">
                Flix
              </span>
            </h1>

            <div className="mt-3 sm:mt-4">
              <InstallAppButton />
            </div>
          </div>

          {/* Tagline */}
          <p className="mt-3 sm:mt-4 w-full max-w-[600px] text-xs sm:text-base font-normal text-[#B7C7F5]">
            Sit back, relax — the movies are on us.
          </p>

          {/* Integrated Glass Pill Search Bar + Live Suggestions Dropdown */}
          <div ref={searchBoxRef} className="relative mt-4 sm:mt-5 w-full max-w-[196px] sm:max-w-[285px] md:max-w-[340px] lg:max-w-[600px]">
            <form
              onSubmit={(e) => {
                requestSeqRef.current += 1;
                setDropdownOpen(false);
                onSearchSubmit(e);
              }}
              className="flex items-center w-full rounded-[var(--arvl-radius-md)] bg-[#0A0F20]/95 sm:bg-[#0A0F20]/80 sm:backdrop-blur-2xl border-[1.7px] border-[var(--arvl-outline-color)] p-1 sm:p-1.5 pl-2.5 sm:pl-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_45px_rgba(0,0,0,0.5)] focus-within:border-[#3568FF] transition-all duration-200"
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
                placeholder="Search movies, series, anime..."
                aria-label="Search movies, series and anime"
                aria-expanded={showDropdown}
                aria-controls="home-movie-suggestions"
                aria-autocomplete="list"
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-[15px] text-white placeholder:text-slate-400 outline-none focus:outline-none pr-1.5 sm:pr-2"
              />

              <button
                type="submit"
                disabled={loading}
                className="px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] active:scale-[0.97] text-white text-[11px] sm:text-sm font-semibold transition-all duration-200 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {loading ? "Searching..." : "Search"}
              </button>
            </form>

            {showDropdown && (
              <div
                id="home-movie-suggestions"
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 top-full mt-1.5 z-50 w-[min(calc(100vw-2rem),340px)] sm:w-full max-h-[60vh] overflow-y-auto rounded-[var(--arvl-radius-md)] bg-[#0D1224]/98 backdrop-blur-xl border-[1.7px] border-[var(--arvl-outline-color)] shadow-[0_16px_45px_rgba(0,0,0,0.8)] text-left"
              >
                {suggestionsLoading && suggestions.length === 0 ? (
                  <div className="p-1.5 space-y-1" aria-busy="true">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-10 rounded-[var(--arvl-radius-xs)] arvl-shimmer"
                      />
                    ))}
                  </div>
                ) : suggestionsError ? (
                  <div className="px-3 py-4 text-center text-xs text-rose-300">
                    {suggestionsError}
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-slate-400">
                    No results for &ldquo;{trimmedQuery}&rdquo;
                  </div>
                ) : (
                  <ul className="p-1 space-y-0.5">
                    {suggestions.map((item, idx) => {
                      const isActive = idx === activeIndex;
                      const badgeStyle =
                        item.kind === "series"
                          ? "bg-[#3568FF]/25 text-[#9AB5FF]"
                          : item.kind === "anime"
                            ? "bg-violet-500/25 text-violet-200"
                            : "bg-white/[0.08] text-slate-300";
                      return (
                        <li
                          key={`${item.kind}-${item.id}`}
                          role="option"
                          aria-selected={isActive}
                        >
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => handleSelectSuggestion(item)}
                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[var(--arvl-radius-xs)] text-left transition cursor-pointer ${
                              isActive
                                ? "bg-[#3568FF]/20"
                                : "hover:bg-white/[0.06]"
                            }`}
                          >
                            <div className="h-10 w-7 shrink-0 rounded-[var(--arvl-radius-tag)] overflow-hidden bg-[#151B30]">
                              {item.poster && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={item.poster}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {item.title}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-300 truncate">
                                <span
                                  className={`px-1 py-0.2 rounded-[var(--arvl-radius-tag)] text-[9px] font-bold uppercase tracking-wide ${badgeStyle}`}
                                >
                                  {item.typeLabel}
                                </span>
                                {item.year > 0 && <span>{item.year}</span>}
                                {item.genre && (
                                  <span className="truncate">· {item.genre}</span>
                                )}
                              </div>
                            </div>

                            <RatingBadge rating={item.rating} size="sm" />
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
            <div className="grid grid-cols-3 items-stretch gap-2 sm:gap-3">
              {TRUST_POINTS.map((point) => (
                <div
                  key={point.label}
                  className="flex items-center justify-start gap-1.5 sm:gap-2.5 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0F1A45]/70 px-2 sm:px-3.5 py-2 sm:py-3"
                >
                  <span className="grid h-5 w-5 sm:h-6 sm:w-6 shrink-0 place-items-center rounded-full bg-[#3568FF]/15 text-[#9AB8FF]">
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
          </div>
        </div>

        {/* Right portrait: stays in the background next to the title and scales boldly on mobile & desktop */}
        <div className="absolute -right-3 -top-3 sm:-right-2 sm:-top-2 lg:right-0 lg:top-0 z-10 w-[64vw] sm:w-[54vw] lg:w-[50%] flex justify-end items-start lg:pr-24 xl:pr-32 pointer-events-none select-none">
          {/* Vibrant blue halo behind portrait */}
          <div
            aria-hidden="true"
            className="absolute right-[6%] sm:right-[18%] lg:right-[38%] top-[4%] lg:top-[12%] w-[210px] h-[210px] sm:w-[290px] sm:h-[290px] lg:w-[330px] lg:h-[330px] rounded-full bg-[#2563EB]/55 blur-[75px] sm:blur-[100px] [html[data-low-end-mode=true]_&]:hidden"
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
