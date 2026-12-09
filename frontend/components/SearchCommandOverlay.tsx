"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import RatingBadge from "@/components/RatingBadge";

interface SearchCommandOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SuggestionItem {
  key: string;
  id: number;
  kind: "movie" | "series";
  title: string;
  year?: number;
  genre?: string;
  rating?: number;
  poster?: string;
  href: string;
}

export default function SearchCommandOverlay({
  isOpen,
  onClose,
}: SearchCommandOverlayProps) {
  if (!isOpen) return null;
  return <SearchCommandDialog onClose={onClose} />;
}

function SearchCommandDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [searchState, setSearchState] = useState<{
    query: string;
    items: SuggestionItem[];
  }>({ query: "", items: [] });
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmedQuery = query.trim();
  const isQueryReady = trimmedQuery.length >= 2;
  const results =
    isQueryReady && searchState.query === trimmedQuery ? searchState.items : [];
  const loading = isQueryReady && searchState.query !== trimmedQuery;

  // Auto-focus input and lock body scroll while open
  useEffect(() => {
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Debounced live suggestions from movies + series APIs
  useEffect(() => {
    if (!isQueryReady) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const [moviesRes, seriesRes] = await Promise.all([
          fetch(`/api/search?q=${encodeURIComponent(trimmedQuery)}`, {
            signal: controller.signal,
          }).catch(() => null),
          fetch(`/api/series?q=${encodeURIComponent(trimmedQuery)}`, {
            signal: controller.signal,
          }).catch(() => null),
        ]);

        if (controller.signal.aborted) return;

        const moviesData =
          moviesRes && moviesRes.ok ? await moviesRes.json().catch(() => null) : null;
        const seriesData =
          seriesRes && seriesRes.ok ? await seriesRes.json().catch(() => null) : null;

        if (controller.signal.aborted) return;

        const rawMovies: Movie[] = Array.isArray(moviesData)
          ? moviesData
          : Array.isArray(moviesData?.movies)
            ? moviesData.movies
            : [];
        const rawSeries: SeriesShow[] = Array.isArray(seriesData)
          ? seriesData
          : Array.isArray(seriesData?.shows)
            ? seriesData.shows
            : [];

        const movieItems: SuggestionItem[] = rawMovies
          .slice(0, 6)
          .map((m) => ({
            key: `movie-${m.id}`,
            id: m.id,
            kind: "movie",
            title: m.title_english || m.title || "Untitled",
            year: m.year,
            genre: m.genres?.[0],
            rating: m.rating,
            poster: m.medium_cover_image || m.large_cover_image,
            href: `/movie/${m.id}`,
          }));

        const seriesItems: SuggestionItem[] = rawSeries
          .slice(0, 4)
          .map((s) => ({
            key: `series-${s.id}`,
            id: s.id,
            kind: "series",
            title: s.name,
            year: s.year,
            genre: s.genres?.[0],
            rating: s.rating,
            poster: s.poster,
            href: `/series/${s.id}`,
          }));

        setSearchState({
          query: trimmedQuery,
          items: [...movieItems, ...seriesItems],
        });
        setActiveIndex(0);
      } catch {
        if (!controller.signal.aborted) {
          setSearchState({ query: trimmedQuery, items: [] });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isQueryReady, trimmedQuery]);

  const handleSelect = (item: SuggestionItem) => {
    onClose();
    router.push(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) handleSelect(target);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-label="Quick search"
      onClick={onClose}
      className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm px-3 pt-4 sm:px-4 sm:pt-[12vh]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-arvl-popover-in w-full max-w-xl rounded-2xl bg-[#0D1224]/95 border border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5 border-b border-white/[0.08]">
          <svg
            className="h-4 w-4 shrink-0 text-[#4F8BFF]"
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

          <input
            ref={inputRef}
            type="text"
            data-no-outline="true"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search movies and series..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-none"
          />

          {loading && (
            <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#4F8BFF] border-t-transparent animate-spin" />
          )}

          {query && !loading && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="text-xs text-slate-400 hover:text-white px-1.5 py-0.5 rounded hover:bg-white/[0.08] transition cursor-pointer"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md bg-white/[0.06] border border-white/[0.1] px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:text-white transition cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Live Suggestions Body */}
        <div className="max-h-[65dvh] sm:max-h-[60vh] overflow-y-auto p-1.5 sm:p-2">
          {query.trim().length < 2 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-300 font-medium">
                Type at least 2 characters for live suggestions
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Search across movies and TV series instantly
              </p>
            </div>
          ) : loading && results.length === 0 ? (
            <div className="space-y-1.5 p-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 rounded-xl arvl-shimmer"
                />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-300">
                No matches found for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try another title or spelling.
              </p>
            </div>
          ) : (
            <ul role="listbox" className="space-y-1">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li key={item.key} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                        isActive
                          ? "bg-[#2F6BFF]/20 border border-[#2F6BFF]/40"
                          : "border border-transparent hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="h-12 w-9 shrink-0 rounded-lg overflow-hidden bg-[#151B30] border border-white/[0.08]">
                        {item.poster ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-500">
                            ?
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide ${
                              item.kind === "series"
                                ? "bg-[#2F6BFF]/25 text-[#9AB5FF]"
                                : "bg-white/[0.08] text-slate-300"
                            }`}
                          >
                            {item.kind === "series" ? "Series" : "Movie"}
                          </span>
                          {item.genre && <span>{item.genre}</span>}
                          {item.year && item.year > 0 && (
                            <span>· {item.year}</span>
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

        {/* Footer keyboard hints */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-white/[0.07] bg-white/[0.02] text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-300 font-sans text-[10px]">
                ↑↓
              </kbd>{" "}
              Navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-300 font-sans text-[10px]">
                ↵
              </kbd>{" "}
              Open
            </span>
          </div>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-300 font-sans text-[10px]">
              Ctrl K
            </kbd>{" "}
            Quick Search
          </span>
        </div>
      </div>
    </div>
  );
}
