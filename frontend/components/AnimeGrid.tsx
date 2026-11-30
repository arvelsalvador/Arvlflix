"use client";

import { FormEvent, useState } from "react";
import type { AnimeShow } from "@/types/anime";
import RatingBadge from "@/components/RatingBadge";
import Pagination from "@/components/Pagination";

export type AnimeFilter = "all" | "newest" | "popular" | "favorites";

interface AnimeGridProps {
  shows: AnimeShow[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  activeFilter: AnimeFilter;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  onPageChange?: (page: number) => void;
  onSelectFilter: (filter: AnimeFilter) => void;
  onSearchAnime: (query: string) => void;
  onOpenAnime: (show: AnimeShow) => void;
  onBackHome: () => void;
}

const FILTERS: { id: AnimeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "newest", label: "Newest" },
  { id: "popular", label: "Popular" },
  { id: "favorites", label: "Favorites" },
];

export default function AnimeGrid({
  shows,
  loading,
  error,
  searchQuery,
  activeGenre,
  activeFilter,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  onPageChange,
  onSelectFilter,
  onSearchAnime,
  onOpenAnime,
  onBackHome,
}: AnimeGridProps) {
  const [input, setInput] = useState(searchQuery);
  const visibleShows = (() => {
    const newest = [...shows].sort((a, b) => b.year - a.year || b.id - a.id);
    const popular = [...shows].sort(
      (a, b) => (b.scored_by ?? 0) - (a.scored_by ?? 0) || b.rating - a.rating
    );
    if (activeFilter === "newest") return newest;
    if (activeFilter === "popular") return shows;
    if (activeFilter === "favorites") {
      return [...shows].sort(
        (a, b) => b.rating - a.rating || (b.scored_by ?? 0) - (a.scored_by ?? 0)
      );
    }
    const mixed: AnimeShow[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < Math.max(newest.length, popular.length); i++) {
      for (const show of [popular[i], newest[i]]) {
        if (show && !seen.has(show.id)) {
          seen.add(show.id);
          mixed.push(show);
        }
      }
    }
    return mixed;
  })();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchAnime(input.trim());
  };

  return (
    <section
      className={
        catalogLayout
          ? "w-full pt-0 pb-16"
          : "w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16"
      }
    >
      {/* Header */}
      {!catalogLayout && (
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-[30px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            {searchQuery
              ? `Anime matching "${searchQuery}"`
              : activeGenre
                ? `${activeGenre} Anime`
                : "Popular Anime"}
          </h2>
          <p className="mt-2 text-[13px] text-slate-400 sm:text-sm">
            {loading
              ? "Loading anime catalog..."
              : "Powered by AniList & Nyaa.si — pick an anime to stream episodes"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search anime..."
              className="w-44 sm:w-60 rounded-full bg-white/[0.06] border border-white/12 px-4 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2F6BFF]/70"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
            >
              Search
            </button>
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setInput("");
                  onSearchAnime("");
                }}
                className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-slate-300 transition cursor-pointer"
              >
                Clear
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-white/[0.03] border border-white/15 text-slate-200 hover:bg-white/[0.09] hover:border-white/25 hover:text-white transition cursor-pointer"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            Back to Home
          </button>
        </div>
      </div>
      )}

      {/* Filter pills */}
      {!searchQuery && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${
            catalogLayout
              ? "h-[64px] mb-2 border-t border-b border-white/[0.07]"
              : "mb-7"
          }`}
        >
          <div
            role="tablist"
            aria-label="Filter anime"
            className="flex flex-wrap items-center gap-2"
          >
            {catalogLayout && (
              <span className="mr-1 text-sm text-slate-500">Sort by:</span>
            )}
            {FILTERS.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectFilter(f.id)}
                  className={`${
                    catalogLayout ? "px-4 py-2 text-sm" : "px-3.5 py-1.5 text-xs"
                  } rounded-full transition cursor-pointer ${
                    active
                      ? "bg-white text-[#0B0E17] font-semibold shadow-[0_4px_14px_rgba(255,255,255,0.16)]"
                      : "bg-[#151A2C] border border-white/[0.06] text-slate-400 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/15"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {!loading && shows.length > 0 && (
            <span
              className={`${
                catalogLayout ? "text-sm" : "text-xs"
              } text-slate-500 tabular-nums`}
            >
              {shows.length} title{shows.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {/* Top pagination */}
      {catalogLayout && currentPage && onPageChange && !error && (
        <Pagination
          currentPage={currentPage}
          hasMore={hasMore}
          loading={loading}
          onPageChange={onPageChange}
          className="my-5"
        />
      )}

      {error && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/25 px-5 py-4 text-sm text-red-300 mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-8">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i}>
              <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden arvl-shimmer border border-white/[0.08]">
                <div className="absolute top-2.5 left-2.5 h-4 w-12 rounded-full bg-white/[0.08]" />
              </div>
              <div className="mt-3 space-y-2 px-0.5">
                <div className="h-4 w-4/5 rounded arvl-shimmer" />
                <div className="h-3.5 w-1/2 rounded arvl-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : shows.length === 0 && !error ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-14 text-center">
          <p className="text-slate-300 text-sm sm:text-base">
            {searchQuery
              ? `No anime matched "${searchQuery}". Try another title.`
              : "No anime could be loaded right now."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-8">
          {visibleShows.map((show) => (
            <article
              key={show.id}
              tabIndex={0}
              onClick={() => onOpenAnime(show)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenAnime(show);
                }
              }}
              className="group flex flex-col cursor-pointer focus:outline-none"
            >
              {/* Poster */}
              <div className="arvl-poster-hover relative aspect-[2/3] w-full overflow-hidden rounded-md border border-white/[0.08] bg-[#101424] shadow-[0_12px_30px_rgba(0,0,0,0.42)] group-focus-visible:ring-2 group-focus-visible:ring-white/70">
                {show.poster ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={show.poster}
                    alt={show.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500 px-3 text-center">
                    {show.title}
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-60 group-hover:opacity-100 pointer-events-none transition-opacity duration-300" />

                {/* Top badges */}
                <div className="absolute left-2.5 top-2.5 z-10">
                  {show.rating > 0 ? (
                    <RatingBadge rating={show.rating} />
                  ) : null}
                </div>
                <div className="absolute right-2.5 top-2.5 z-10">
                  <span className="px-2 py-0.5 rounded-full bg-[#2F6BFF]/85 backdrop-blur-md border border-[#5B8EFF]/40 text-[10px] font-bold uppercase tracking-wide text-white">
                    {show.type || "Anime"}
                  </span>
                </div>

                {/* Hover Watch CTA */}
                <div className="absolute inset-x-2.5 bottom-3 z-10 opacity-0 translate-y-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0">
                  <span className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_22px_rgba(47,107,255,0.5)] transition">
                    <svg
                      className="h-3 w-3"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
                    </svg>
                    Watch Anime
                  </span>
                </div>
              </div>

              {/* Meta */}
              <div className="mt-3 px-0.5">
                <div className="flex items-start gap-2">
                  <h4
                    className={`${
                      catalogLayout ? "text-base" : "text-sm"
                    } min-w-0 flex-1 font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7AA4FF] transition-colors`}
                  >
                    {show.title}
                  </h4>
                  {show.year > 0 && <span className="shrink-0 pt-0.5 text-xs font-medium tabular-nums text-slate-400">{show.year}</span>}
                </div>

                <div
                  className={`mt-2 flex min-h-6 items-center gap-2 ${
                    catalogLayout ? "text-sm" : "text-xs"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {show.genres[0] && (
                      <span
                        className={`px-2 py-0.5 rounded-md bg-[#171D30] border border-white/[0.05] ${
                          catalogLayout ? "text-xs" : "text-[11px]"
                        } font-medium text-slate-300/90 truncate`}
                      >
                        {show.genres[0]}
                      </span>
                    )}
                  </div>
                  {show.rating > 0 && (
                    <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-[#F5B942]">
                      <span aria-hidden="true">★</span>{show.rating.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Bottom pagination */}
      {catalogLayout && currentPage && onPageChange && !error && !loading && (
        <Pagination
          currentPage={currentPage}
          hasMore={hasMore}
          loading={loading}
          onPageChange={onPageChange}
          className="mt-10"
        />
      )}
    </section>
  );
}
