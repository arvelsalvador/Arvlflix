"use client";

import { useMemo } from "react";
import clsx from "clsx";
import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";
import { useHoverPrefetch } from "@/features/movies/model/useHoverPrefetch";
import { getCoverCandidates } from "@/features/movies/model/movieHelpers";
import CatalogCardShell from "@/features/shared/catalog/view/CatalogCardShell";

export interface MovieCardProps {
  movie: Movie;
  saved: boolean;
  isLoading: boolean;
  catalogLayout: boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
  onPrefetch?: (movie: Movie) => void;
}

function BookmarkButton({
  saved,
  onToggle,
}: {
  saved: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={saved ? "Remove from My List" : "Add to My List"}
      className={clsx(
        "h-8 w-8 rounded-[12px] backdrop-blur-md border flex items-center justify-center transition cursor-pointer",
        saved
          ? "bg-[#2F6BFF] border-[#5B8EFF] text-white shadow-[0_4px_14px_rgba(47,107,255,0.45)]"
          : "bg-black/55 border-white/12 text-white/90 hover:bg-black/80 hover:border-white/25 hover:text-white"
      )}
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
  );
}

export default function MovieCard({
  movie,
  saved,
  isLoading,
  catalogLayout,
  onPlay,
  onToggleMyList,
  onPrefetch,
}: MovieCardProps) {
  const coverCandidates = useMemo(() => getCoverCandidates(movie), [movie]);
  const { onMouseEnter, onMouseLeave } = useHoverPrefetch(movie, onPrefetch);

  const torrent = pickBestTorrent(movie.torrents);
  const seeds = torrent?.seeds;

  return (
    <CatalogCardShell
      id={movie.id}
      title={movie.title_english}
      posterUrls={coverCandidates}
      rating={movie.rating}
      year={movie.year}
      genre={movie.genres?.[0]}
      catalogLayout={catalogLayout}
      isLoading={isLoading}
      onSelect={() => onPlay(movie)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      topRightBadge={
        <BookmarkButton saved={saved} onToggle={() => onToggleMyList(movie)} />
      }
      metaRight={
        typeof seeds === "number" && seeds > 0 ? (
          <span className="ml-auto inline-flex items-center gap-1.5 text-slate-400 tabular-nums shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]" />
            {seeds} seeds
          </span>
        ) : undefined
      }
      metaExtra={
        torrent?.quality ? (
          <p
            className={clsx(
              "mt-1.5 text-slate-500 tabular-nums line-clamp-1",
              catalogLayout ? "text-xs" : "text-[11px]"
            )}
          >
            {torrent.quality}
            {torrent.size ? ` – ${torrent.size}` : ""}
          </p>
        ) : undefined
      }
    />
  );
}
