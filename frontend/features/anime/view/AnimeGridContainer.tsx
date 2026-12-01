"use client";

import { useMemo } from "react";
import type { AnimeShow } from "@/types/anime";
import { sortAnimeShows } from "@/features/anime/model/animeHelpers";
import type { AnimeFilter } from "@/features/anime/model/types";
import AnimeGridView from "@/features/anime/view/AnimeGrid";

export type { AnimeFilter };

export interface AnimeGridProps {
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

export default function AnimeGrid({
  shows,
  activeFilter,
  ...rest
}: AnimeGridProps) {
  const visibleShows = useMemo(
    () => sortAnimeShows(shows, activeFilter),
    [shows, activeFilter]
  );

  return (
    <AnimeGridView
      visibleShows={visibleShows}
      totalCount={shows.length}
      activeFilter={activeFilter}
      {...rest}
    />
  );
}
