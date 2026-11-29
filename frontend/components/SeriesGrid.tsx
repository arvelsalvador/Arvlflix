"use client";

import { FormEvent, useState } from "react";
import type { SeriesShow } from "@/types/series";
import RatingBadge from "@/components/RatingBadge";

interface SeriesGridProps {
  shows: SeriesShow[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  onSearchSeries: (query: string) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onBackHome: () => void;
}

export default function SeriesGrid({
  shows,
  loading,
  error,
  searchQuery,
  activeGenre,
  onSearchSeries,
  onOpenSeries,
  onBackHome,
}: SeriesGridProps) {
  const [input, setInput] = useState(searchQuery);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSeries(input.trim());
  };

  return (
    <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            {searchQuery
              ? `TV Series matching "${searchQuery}"`
              : activeGenre
                ? `${activeGenre} Series`
                : "Popular TV Series"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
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

      {error && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/25 px-5 py-4 text-sm text-red-300 mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="rounded-md bg-[#101424] border border-white/[0.08] overflow-hidden"
            >
              <div className="relative aspect-[2/3] w-full arvl-shimmer">
                <div className="absolute top-2.5 left-2.5 h-4 w-12 rounded-full bg-white/[0.08]" />
              </div>
              <div className="p-3.5 space-y-2">
                <div className="h-4 w-3/4 rounded arvl-shimmer" />
                <div className="h-3 w-1/2 rounded arvl-shimmer" />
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
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
          {shows.map((show) => (
            <article
              key={show.id}
              onClick={() => onOpenSeries(show)}
              className="group rounded-md bg-[#101424] border border-white/[0.08] hover:border-white/20 overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.38)] flex flex-col transition-all duration-300 cursor-pointer"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#161B30]">
                {show.poster ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={show.poster}
                    alt={show.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-xs text-slate-500">
                    No Poster
                  </div>
                )}

                <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between">
                  {show.rating > 0 ? (
                    <RatingBadge rating={show.rating} />
                  ) : (
                    <span />
                  )}

                  <span className="px-2 py-0.5 rounded-full bg-[#2F6BFF]/85 backdrop-blur-md text-[10px] font-bold uppercase tracking-wide text-white">
                    Series
                  </span>
                </div>
              </div>

              <div className="p-3.5 flex flex-col flex-1">
                <h3 className="text-sm font-bold text-white line-clamp-1">
                  {show.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                  {show.year > 0 ? show.year : "TV"}
                  {show.genres[0] ? ` · ${show.genres[0]}` : ""}
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenSeries(show);
                  }}
                  className="mt-auto pt-3"
                >
                  <span className="block w-full py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2558DB] text-white text-xs font-semibold transition text-center">
                    View Episodes
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
