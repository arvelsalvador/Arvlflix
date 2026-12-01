"use client";

import { useMemo, useState } from "react";
import type { Movie } from "@/types/movie";
import { MOVIE_SORT } from "@/features/movies/model/constants";
import { sortAndFilterMovies } from "@/features/movies/model/movieHelpers";
import { prefetchMovieDetail } from "@/features/movies/model/movieService";
import type { MovieSort } from "@/features/movies/model/types";
import MovieGridView from "@/features/movies/view/MovieGrid";

export interface MovieGridProps {
  title: string;
  subtitle?: string;
  movies: Movie[];
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  playingMovieId?: number | null;
  streamLoading?: boolean;
  showBackHome?: boolean;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  onPageChange?: (page: number) => void;
  isInMyList: (movieId: number) => boolean;
  myList?: Movie[];
  sort?: MovieSort;
  onSortChange?: (sort: MovieSort) => void;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
  onBackHome?: () => void;
}

export default function MovieGrid({
  title,
  subtitle,
  movies,
  loading,
  error,
  emptyMessage,
  playingMovieId = null,
  streamLoading = false,
  showBackHome = false,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  onPageChange,
  isInMyList,
  myList = [],
  sort: controlledSort,
  onSortChange,
  onPlay,
  onToggleMyList,
  onBackHome,
}: MovieGridProps) {
  const [filterState, setFilterState] = useState<{
    scope: string;
    value: MovieSort;
  }>({ scope: title, value: MOVIE_SORT.ALL });

  // Reset uncontrolled filter back to "all" when switching views
  const activeSort: MovieSort =
    controlledSort ??
    (filterState.scope === title ? filterState.value : MOVIE_SORT.ALL);

  const handleSortChange = (value: MovieSort) => {
    setFilterState({ scope: title, value });
    onSortChange?.(value);
  };

  const visibleMovies = useMemo(
    () => sortAndFilterMovies(movies, activeSort, myList),
    [movies, activeSort, myList]
  );

  return (
    <MovieGridView
      title={title}
      subtitle={subtitle}
      visibleMovies={visibleMovies}
      totalCount={movies.length}
      activeSort={activeSort}
      loading={loading}
      error={error}
      emptyMessage={emptyMessage}
      playingMovieId={playingMovieId}
      streamLoading={streamLoading}
      showBackHome={showBackHome}
      catalogLayout={catalogLayout}
      currentPage={currentPage}
      hasMore={hasMore}
      onSortChange={handleSortChange}
      onPageChange={onPageChange}
      isInMyList={isInMyList}
      onPlay={onPlay}
      onToggleMyList={onToggleMyList}
      onPrefetch={prefetchMovieDetail}
      onBackHome={onBackHome}
    />
  );
}
