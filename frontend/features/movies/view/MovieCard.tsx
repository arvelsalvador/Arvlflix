"use client";

import { useMemo } from "react";
import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";
import { resolveMovieResolutionSources } from "@/lib/mediaQuality";
import { useHoverPrefetch } from "@/features/movies/model/useHoverPrefetch";
import { getCoverCandidates } from "@/features/movies/model/movieHelpers";
import ResolutionBadge from "@/components/ResolutionBadge";
import CatalogCardShell from "@/features/shared/catalog/view/CatalogCardShell";

export interface MovieCardProps {
  movie: Movie;
  saved?: boolean;
  isLoading: boolean;
  catalogLayout: boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList?: (movie: Movie) => void;
  onPrefetch?: (movie: Movie) => void;
}

export default function MovieCard({
  movie,
  isLoading,
  catalogLayout,
  onPlay,
  onPrefetch,
}: MovieCardProps) {
  const coverCandidates = useMemo(() => getCoverCandidates(movie), [movie]);
  const { onMouseEnter, onMouseLeave } = useHoverPrefetch(movie, onPrefetch);

  const torrent = pickBestTorrent(movie.torrents);
  const seeds = torrent?.seeds;
  const resolutionSources = resolveMovieResolutionSources(movie);

  return (
    <CatalogCardShell
      id={movie.id}
      title={movie.title_english}
      posterUrls={coverCandidates}
      rating={movie.rating}
      year={movie.year}
      genre={movie.genres?.[0]}
      seeds={seeds}
      catalogLayout={catalogLayout}
      isLoading={isLoading}
      onSelect={() => onPlay(movie)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      topRightBadge={
        resolutionSources.label ? (
          <ResolutionBadge
            torrentQuality={resolutionSources.torrent}
            embeddedQuality={resolutionSources.embedded}
            variant="poster"
            size="sm"
          />
        ) : undefined
      }
    />
  );
}
