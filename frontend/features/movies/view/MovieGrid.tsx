"use client";

import type { Movie } from "@/types/movie";
import Pagination from "@/components/Pagination";
import { MOVIE_SORT } from "@/features/movies/model/constants";
import type { MovieSort } from "@/features/movies/model/types";
import CatalogBackHomeButton from "@/features/shared/catalog/view/CatalogBackHomeButton";
import CatalogEmptyState from "@/features/shared/catalog/view/CatalogEmptyState";
import CatalogErrorBanner from "@/features/shared/catalog/view/CatalogErrorBanner";
import CatalogGrid from "@/features/shared/catalog/view/CatalogGrid";
import CatalogGridSkeleton from "@/features/shared/catalog/view/CatalogGridSkeleton";
import CatalogPageHeader from "@/features/shared/catalog/view/CatalogPageHeader";
import CatalogSortBar from "@/features/shared/catalog/view/CatalogSortBar";
import MovieCard from "./MovieCard";

export interface MovieGridViewProps {
  title: string;
  subtitle?: string;
  visibleMovies: Movie[];
  totalCount: number;
  activeSort: MovieSort;
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  playingMovieId?: number | null;
  streamLoading?: boolean;
  showBackHome?: boolean;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  totalPages?: number;
  canClearFilters?: boolean;
  onSortChange: (sort: MovieSort) => void;
  onClearFilters?: () => void;
  onPageChange?: (page: number) => void;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
  onPrefetch?: (movie: Movie) => void;
  onBackHome?: () => void;
}

export default function MovieGridView({
  title,
  subtitle,
  visibleMovies,
  totalCount,
  activeSort,
  loading,
  error,
  emptyMessage,
  playingMovieId = null,
  streamLoading = false,
  showBackHome = false,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  totalPages,
  canClearFilters,
  onSortChange,
  onClearFilters,
  onPageChange,
  isInMyList,
  onPlay,
  onToggleMyList,
  onPrefetch,
  onBackHome,
}: MovieGridViewProps) {
  const showPagination =
    catalogLayout &&
    activeSort !== MOVIE_SORT.FAVORITES &&
    Boolean(currentPage) &&
    Boolean(onPageChange) &&
    !error &&
    !loading &&
    visibleMovies.length > 0;

  const countText =
    activeSort === MOVIE_SORT.ALL || visibleMovies.length === totalCount
      ? `${visibleMovies.length} title${visibleMovies.length === 1 ? "" : "s"}`
      : `${visibleMovies.length} of ${totalCount} titles`;

  const renderContent = () => {
    if (loading) return <CatalogGridSkeleton />;

    if (totalCount === 0 && !error) {
      return (
        <CatalogEmptyState
          message={emptyMessage}
          actionLabel={
            showBackHome && onBackHome ? "Browse Trending Movies" : undefined
          }
          actionVariant="primary"
          onAction={onBackHome}
        />
      );
    }

    if (visibleMovies.length === 0) {
      return (
        <CatalogEmptyState
          message="No movies match this filter."
          actionLabel="Show all movies"
          actionVariant="secondary"
          onAction={() => onSortChange(MOVIE_SORT.ALL)}
        />
      );
    }

    return (
      <CatalogGrid>
        {visibleMovies.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            saved={isInMyList(movie.id)}
            isLoading={streamLoading && playingMovieId === movie.id}
            catalogLayout={catalogLayout}
            onPlay={onPlay}
            onToggleMyList={onToggleMyList}
            onPrefetch={onPrefetch}
          />
        ))}
      </CatalogGrid>
    );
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
        <CatalogPageHeader title={title} subtitle={subtitle}>
          {showBackHome && onBackHome && (
            <CatalogBackHomeButton onClick={onBackHome} />
          )}
        </CatalogPageHeader>
      )}

      {/* Filter chips */}
      {!loading && totalCount > 0 && (
        <CatalogSortBar
          activeSort={activeSort}
          ariaLabel="Filter movies"
          countText={countText}
          catalogLayout={catalogLayout}
          canClear={canClearFilters ?? activeSort !== MOVIE_SORT.ALL}
          onSortChange={onSortChange}
          onClearFilters={onClearFilters ?? (() => onSortChange(MOVIE_SORT.ALL))}
        />
      )}

      {/* Top pagination */}
      {showPagination && currentPage && onPageChange && (
        <Pagination
          currentPage={currentPage}
          hasMore={hasMore}
          totalPages={totalPages}
          loading={loading}
          onPageChange={onPageChange}
          className="my-5"
        />
      )}

      {error && <CatalogErrorBanner message={error} />}

      {renderContent()}

      {/* Bottom pagination */}
      {showPagination && !loading && currentPage && onPageChange && (
        <Pagination
          currentPage={currentPage}
          hasMore={hasMore}
          totalPages={totalPages}
          loading={loading}
          onPageChange={onPageChange}
          className="mt-10"
        />
      )}
    </section>
  );
}
