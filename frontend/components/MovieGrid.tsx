"use client";

import { useMemo, useState } from "react";
import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";
import RatingBadge from "@/components/RatingBadge";
import Pagination from "@/components/Pagination";

interface MovieGridProps {
  title: string;
  subtitle?: string;
  movies: Movie[];
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  playingMovieId: number | null;
  streamLoading: boolean;
  showBackHome?: boolean;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  onPageChange?: (page: number) => void;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
  onBackHome?: () => void;
}

type GridFilter = "all" | "top" | "newest" | "seeded";

const FILTERS: { id: GridFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "top", label: "8.0 and up" },
  { id: "newest", label: "Newest" },
  { id: "seeded", label: "Most seeded" },
];

// Fallback poster gradients (used only when a cover image is missing or fails to load)
const FALLBACK_GRADIENTS = [
  "from-[#7C3AED] via-[#4C1D95] to-[#1E1B4B]",
  "from-[#F97316] via-[#9A3412] to-[#2A0F0A]",
  "from-[#DC2626] via-[#7F1D1D] to-[#1F0A0A]",
  "from-[#EC4899] via-[#9D174D] to-[#3B0764]",
  "from-[#3B82F6] via-[#1E3A8A] to-[#450A0A]",
  "from-[#F59E0B] via-[#92400E] to-[#1C1006]",
  "from-[#14B8A6] via-[#1E40AF] to-[#312E81]",
  "from-[#475569] via-[#1E293B] to-[#020617]",
];

const maxSeeds = (movie: Movie) =>
  Math.max(0, ...(movie.torrents ?? []).map((t) => t.seeds ?? 0));

/** "John Wick: Chapter 3 – Parabellum" -> "John Wick" */
const shortTitle = (title: string) =>
  title.split(/\s*[:–—]\s*|\s+-\s+/)[0] || title;

const formatRating = (rating: number) =>
  Number.isInteger(rating) ? String(rating) : rating.toFixed(1);

export default function MovieGrid({
  title,
  subtitle,
  movies,
  loading,
  error,
  emptyMessage,
  playingMovieId,
  streamLoading,
  showBackHome = false,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  onPageChange,
  isInMyList,
  onPlay,
  onToggleMyList,
  onBackHome,
}: MovieGridProps) {
  const [filterState, setFilterState] = useState<{
    scope: string;
    value: GridFilter;
  }>({ scope: title, value: "all" });

  // Automatically default back to "all" when switching between Popular, Genre, Search, or My List views
  const filter: GridFilter =
    filterState.scope === title ? filterState.value : "all";
  const setFilter = (value: GridFilter) =>
    setFilterState({ scope: title, value });

  const visibleMovies = useMemo(() => {
    switch (filter) {
      case "top":
        return movies.filter((m) => m.rating >= 8);
      case "newest":
        return [...movies].sort((a, b) => b.year - a.year || b.rating - a.rating);
      case "seeded":
        return [...movies].sort((a, b) => maxSeeds(b) - maxSeeds(a));
      default:
        return movies;
    }
  }, [movies, filter]);

  return (
    <section
      className={
        catalogLayout
          ? "w-full pt-0 pb-16"
          : "w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16"
      }
    >
      {/* Header */}
      {!catalogLayout && <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-white leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
              {subtitle}
            </p>
          )}
        </div>

        {showBackHome && onBackHome && (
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
        )}
      </div>}

      {/* Filter chips */}
      {!loading && movies.length > 0 && (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${catalogLayout ? "h-[64px] mb-2 border-t border-b border-white/[0.07]" : "mb-7"}`}>
          <div
            role="tablist"
            aria-label="Filter movies"
            className="flex flex-wrap items-center gap-2"
          >
            {catalogLayout && (
              <span className="mr-1 text-sm text-slate-500">Sort by:</span>
            )}
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`${catalogLayout ? "px-4 py-2 text-sm" : "px-3.5 py-1.5 text-xs"} rounded-full transition cursor-pointer ${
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

          <span className={`${catalogLayout ? "text-sm" : "text-xs"} text-slate-500 tabular-nums`}>
            {filter === "all"
              ? `${movies.length} title${movies.length === 1 ? "" : "s"}`
              : `${visibleMovies.length} of ${movies.length} titles`}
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
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="h-3.5 w-1/2 rounded arvl-shimmer" />
                  <div className="h-3.5 w-1/4 rounded arvl-shimmer" />
                </div>
                <div className="h-3 w-2/5 rounded arvl-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : movies.length === 0 && !error ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-14 text-center">
          <p className="text-slate-300 text-sm sm:text-base">{emptyMessage}</p>
          {showBackHome && onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="mt-5 px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-white text-sm font-semibold transition cursor-pointer"
            >
              Browse Trending Movies
            </button>
          )}
        </div>
      ) : visibleMovies.length === 0 ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-14 text-center">
          <p className="text-slate-300 text-sm">No movies match this filter.</p>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mt-4 px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition cursor-pointer"
          >
            Show all movies
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-8">
          {visibleMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              saved={isInMyList(movie.id)}
              isLoading={streamLoading && playingMovieId === movie.id}
              catalogLayout={catalogLayout}
              onPlay={onPlay}
              onToggleMyList={onToggleMyList}
            />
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

interface MovieCardProps {
  movie: Movie;
  saved: boolean;
  isLoading: boolean;
  catalogLayout: boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

function MovieCard({
  movie,
  saved,
  isLoading,
  catalogLayout,
  onPlay,
  onToggleMyList,
}: MovieCardProps) {
  const coverCandidates = useMemo(
    () =>
      [movie.large_cover_image, movie.medium_cover_image].filter(
        (src): src is string => Boolean(src && src.trim())
      ),
    [movie.large_cover_image, movie.medium_cover_image]
  );

  const [coverIndex, setCoverIndex] = useState(0);
  const activeCover = coverCandidates[coverIndex];
  const showImage = Boolean(activeCover);

  const torrent = pickBestTorrent(movie.torrents);
  const canPlay = Boolean(movie.imdb_code || torrent);
  const gradient = FALLBACK_GRADIENTS[movie.id % FALLBACK_GRADIENTS.length];
  const genre = movie.genres?.[0];
  const seeds = torrent?.seeds;

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPlay(movie);
    }
  };

  return (
    <article
      tabIndex={0}
      onClick={() => onPlay(movie)}
      onKeyDown={handleCardKeyDown}
      className="group flex flex-col cursor-pointer focus:outline-none"
    >
      {/* Poster */}
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden rounded-md border border-white/[0.08] ${
          showImage ? "bg-[#101424]" : `bg-gradient-to-b ${gradient}`
        } shadow-[0_12px_30px_rgba(0,0,0,0.42)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-white/25 group-hover:shadow-[0_22px_44px_rgba(0,0,0,0.6)] group-focus-visible:ring-2 group-focus-visible:ring-[#2F6BFF]`}
      >
        {showImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeCover}
            alt={movie.title_english}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setCoverIndex((idx) => idx + 1)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        )}

        {/* Subtle bottom vignette (strengthens on hover for Watch Now contrast) */}
        <div
          className={`absolute inset-x-0 bottom-0 pointer-events-none transition-opacity duration-300 ${
            showImage
              ? "h-2/5 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-65 group-hover:opacity-100"
              : "h-1/2 bg-gradient-to-t from-black/85 via-black/35 to-transparent opacity-100"
          }`}
        />

        {/* Top row: Rating badge + Bookmark */}
        <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between">
          {movie.rating > 0 ? (
            <RatingBadge rating={movie.rating} />
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMyList(movie);
            }}
            aria-label={saved ? "Remove from My List" : "Add to My List"}
            className={`h-8 w-8 rounded-full backdrop-blur-md border flex items-center justify-center transition cursor-pointer ${
              saved
                ? "bg-[#2F6BFF] border-[#5B8EFF] text-white shadow-[0_4px_14px_rgba(47,107,255,0.45)]"
                : "bg-black/55 border-white/12 text-white/90 hover:bg-black/80 hover:border-white/25 hover:text-white"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill={saved ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            >
              <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>

        {/* Fallback overlay title (shown only when poster artwork is unavailable) */}
        {!showImage && (
          <h3 className="absolute inset-x-3.5 bottom-3.5 z-10 text-lg sm:text-xl font-bold leading-tight text-white line-clamp-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-opacity duration-200 group-hover:opacity-0">
            {shortTitle(movie.title_english)}
          </h3>
        )}

        {/* Watch Now CTA (slides in on hover / keyboard focus) */}
        <div className="absolute inset-x-2.5 bottom-3 z-10 opacity-0 translate-y-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0">
          {canPlay ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlay(movie);
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_22px_rgba(47,107,255,0.5)] transition cursor-pointer"
            >
              {isLoading ? (
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <svg
                  className="h-3 w-3"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
                </svg>
              )}
              {isLoading ? "Loading..." : "Watch Now"}
            </button>
          ) : (
            <span className="block w-full text-center py-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-slate-300 text-xs sm:text-sm font-medium">
              Unavailable
            </span>
          )}
        </div>
      </div>

      {/* Metadata below poster */}
      <div className="mt-3 px-0.5 flex flex-col flex-1">
        <h4 className={`${catalogLayout ? "text-base" : "text-sm"} font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7AA4FF] transition-colors`}>
          {movie.title_english}
        </h4>

        <div className="mt-auto pt-2">
          <div className={`flex items-center justify-between gap-2 ${catalogLayout ? "text-sm" : "text-xs"}`}>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-slate-400 tabular-nums">{movie.year}</span>
              {genre && (
                <span className={`px-2 py-0.5 rounded-md bg-[#171D30] border border-white/[0.05] ${catalogLayout ? "text-xs" : "text-[11px]"} font-medium text-slate-300/90 truncate`}>
                  {genre}
                </span>
              )}
            </div>
            {typeof seeds === "number" && seeds > 0 && (
              <span className="inline-flex items-center gap-1.5 text-slate-400 tabular-nums shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]" />
                {seeds} seeds
              </span>
            )}
          </div>

          {torrent?.quality && (
            <p className={`mt-1.5 ${catalogLayout ? "text-xs" : "text-[11px]"} text-slate-500 tabular-nums line-clamp-1`}>
              {torrent.quality}
              {torrent.size ? ` – ${torrent.size}` : ""}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
