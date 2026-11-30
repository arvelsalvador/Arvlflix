"use client";

import { FormEvent, useMemo, useState } from "react";
import type { SeriesShow } from "@/types/series";
import RatingBadge from "@/components/RatingBadge";
import Pagination from "@/components/Pagination";

interface SeriesGridProps {
  shows: SeriesShow[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  catalogLayout?: boolean;
  sort?: SeriesSort;
  onSortChange?: (sort: SeriesSort) => void;
  currentPage?: number;
  hasMore?: boolean;
  onPageChange?: (page: number) => void;
  onSearchSeries: (query: string) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onBackHome: () => void;
}

export type SeriesSort = "all" | "newest" | "popular" | "favorites";

const SERIES_FILTERS: { id: SeriesSort; label: string }[] = [
  { id: "all", label: "All" },
  { id: "newest", label: "Newest" },
  { id: "popular", label: "Popular" },
  { id: "favorites", label: "Favorites" },
];

export default function SeriesGrid({
  shows,
  loading,
  error,
  searchQuery,
  activeGenre,
  catalogLayout = false,
  sort: controlledSort,
  onSortChange,
  currentPage,
  hasMore = false,
  onPageChange,
  onSearchSeries,
  onOpenSeries,
  onBackHome,
}: SeriesGridProps) {
  const [input, setInput] = useState(searchQuery);
  const [internalSort, setInternalSort] = useState<SeriesSort>("all");
  const sort = controlledSort ?? internalSort;
  const setSort = (value: SeriesSort) => {
    setInternalSort(value);
    onSortChange?.(value);
  };

  const visibleShows = useMemo(() => {
    switch (sort) {
      case "newest":
        return [...shows].sort((a, b) => b.year - a.year || b.rating - a.rating);
      case "popular":
        return shows;
      case "favorites":
        return [...shows].sort((a, b) => b.rating - a.rating || b.year - a.year);
      case "all": {
        const newest = [...shows].sort((a, b) => b.year - a.year || b.rating - a.rating);
        const popular = [...shows].sort((a, b) => b.rating - a.rating || b.year - a.year);
        const result: SeriesShow[] = [];
        const seen = new Set<number>();
        for (let i = 0; i < Math.max(newest.length, popular.length); i++) {
          for (const show of [popular[i], newest[i]]) {
            if (show && !seen.has(show.id)) {
              seen.add(show.id);
              result.push(show);
            }
          }
        }
        return result;
      }
      default:
        return shows;
    }
  }, [shows, sort]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSeries(input.trim());
  };

  return (
    <section
      className={
        catalogLayout
          ? "w-full pt-0 pb-16"
          : "w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16"
      }
    >
      {!catalogLayout && (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-[family-name:var(--font-poppins)] text-[30px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
              {searchQuery
                ? `TV Series matching "${searchQuery}"`
                : activeGenre
                  ? `${activeGenre} Series`
                  : "Popular TV Series"}
            </h2>
            <p className="mt-2 text-[13px] text-slate-400 sm:text-sm">
              {loading
                ? "Loading TV series..."
                : `${shows.length} series available — pick a show to browse seasons & episodes`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search TV series..."
                className="w-48 sm:w-64 rounded-full bg-white/[0.06] border border-white/12 px-4 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2F6BFF]/70"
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
                    onSearchSeries("");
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
              className="px-4 py-1.5 rounded-full text-xs font-medium bg-white/[0.06] border border-white/10 text-slate-300 hover:bg-white/[0.12] hover:text-white transition cursor-pointer"
            >
              ← Back to Home
            </button>
          </div>
        </div>
      )}

      {/* Sort / Filter bar */}
      {!loading && shows.length > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${
            catalogLayout
              ? "h-[64px] mb-2 border-t border-b border-white/[0.07]"
              : "mb-7"
          }`}
        >
          <div
            role="tablist"
            aria-label="Filter series"
            className="flex flex-wrap items-center gap-2"
          >
            {catalogLayout && (
              <span className="mr-1 text-sm text-slate-500">Sort by:</span>
            )}
            {SERIES_FILTERS.map((f) => {
              const active = sort === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSort(f.id)}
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

          <span
            className={`${
              catalogLayout ? "text-sm" : "text-xs"
            } text-slate-500 tabular-nums`}
          >
            {sort === "all"
              ? `${shows.length} title${shows.length === 1 ? "" : "s"}`
              : `${visibleShows.length} of ${shows.length} titles`}
          </span>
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
              ? `No TV series matched "${searchQuery}". Try another title.`
              : "No TV series could be loaded right now."}
          </p>
        </div>
      ) : visibleShows.length === 0 ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-14 text-center">
          <p className="text-slate-300 text-sm">No TV series match this filter.</p>
          <button
            type="button"
            onClick={() => setSort("all")}
            className="mt-4 px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition cursor-pointer"
          >
            Show all series
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-8">
          {visibleShows.map((show) => (
            <article
              key={show.id}
              tabIndex={0}
              onClick={() => onOpenSeries(show)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenSeries(show);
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
                    alt={show.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500 px-3 text-center">
                    {show.name}
                  </div>
                )}

                {/* Subtle bottom vignette */}
                <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-65 group-hover:opacity-100 pointer-events-none transition-opacity duration-300" />

                {/* Top row: Rating badge */}
                <div className="absolute left-2.5 top-2.5 z-10">
                  {show.rating > 0 ? (
                    <RatingBadge rating={show.rating} />
                  ) : null}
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
                    Watch Now
                  </span>
                </div>
              </div>

              {/* Metadata below poster */}
              <div className="mt-3 px-0.5">
                <div className="flex items-start gap-2">
                  <h4
                    className={`${
                      catalogLayout ? "text-base" : "text-sm"
                    } min-w-0 flex-1 font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7AA4FF] transition-colors`}
                  >
                    {show.name}
                  </h4>
                  {show.year > 0 && <span className="shrink-0 pt-0.5 text-xs font-medium tabular-nums text-slate-400">{show.year}</span>}
                </div>

                <div className="mt-2">
                  <div
                    className={`flex min-h-6 items-center gap-2 ${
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
