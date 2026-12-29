"use client";

import type { ReactNode } from "react";
import type { AnimeShow } from "@/types/anime";
import Pagination from "@/components/Pagination";
import { ANIME_FILTER } from "@/features/anime/model/constants";
import type { AnimeFilter } from "@/features/anime/model/types";
import CatalogBackHomeButton from "@/features/shared/catalog/view/CatalogBackHomeButton";
import CatalogEmptyState from "@/features/shared/catalog/view/CatalogEmptyState";
import CatalogErrorBanner from "@/features/shared/catalog/view/CatalogErrorBanner";
import CatalogGrid from "@/features/shared/catalog/view/CatalogGrid";
import CatalogGridSkeleton from "@/features/shared/catalog/view/CatalogGridSkeleton";
import CatalogPageHeader from "@/features/shared/catalog/view/CatalogPageHeader";
import CatalogSearchForm from "@/features/shared/catalog/view/CatalogSearchForm";
import CatalogSortBar from "@/features/shared/catalog/view/CatalogSortBar";
import { useCatalogRefine } from "@/features/shared/catalog/model/useCatalogRefine";
import AnimeCard from "./AnimeCard";

export interface AnimeGridViewProps {
  genreBar?: ReactNode;
  toolbarRight?: ReactNode;
  visibleShows: AnimeShow[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  activeFilter: AnimeFilter;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  totalPages?: number;
  canClearFilters?: boolean;
  onPageChange?: (page: number) => void;
  onSelectFilter: (filter: AnimeFilter) => void;
  onClearFilters?: () => void;
  onSearchAnime: (query: string) => void;
  onOpenAnime: (show: AnimeShow) => void;
  onBackHome: () => void;
}

export default function AnimeGridView({
  genreBar,
  toolbarRight,
  visibleShows: baseVisibleShows,
  totalCount,
  loading,
  error,
  searchQuery,
  activeGenre,
  activeFilter,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  totalPages,
  canClearFilters,
  onPageChange,
  onSelectFilter,
  onClearFilters,
  onSearchAnime,
  onOpenAnime,
  onBackHome,
}: AnimeGridViewProps) {
  const { refine, apply } = useCatalogRefine();
  const visibleShows = apply(baseVisibleShows);
  const showPagination =
    catalogLayout &&
    Boolean(currentPage) &&
    Boolean(onPageChange) &&
    !error &&
    !loading &&
    visibleShows.length > 0;

  const countText =
    !loading && totalCount > 0
      ? activeFilter === ANIME_FILTER.ALL || visibleShows.length === totalCount
        ? `${visibleShows.length} title${visibleShows.length === 1 ? "" : "s"}`
        : `${visibleShows.length} of ${totalCount} titles`
      : undefined;

  let heading = "Popular Anime";
  if (searchQuery) {
    heading = `Anime matching "${searchQuery}"`;
  } else if (activeGenre) {
    heading = `${activeGenre} Anime`;
  }

  const subtitle = loading
    ? "Loading anime catalog..."
    : "Powered by AniList & Nyaa.si — pick an anime to stream episodes";

  const renderContent = () => {
    if (loading) return <CatalogGridSkeleton compactMeta />;

    if (totalCount === 0) {
      if (error) return null;
      return (
        <CatalogEmptyState
          message={
            searchQuery
              ? `No anime matched "${searchQuery}". Try another title.`
              : "No anime could be loaded right now."
          }
        />
      );
    }

    if (visibleShows.length === 0) {
      return (
        <CatalogEmptyState
          message="No anime match this filter."
          actionLabel="Show all anime"
          actionVariant="secondary"
          onAction={() => onSelectFilter(ANIME_FILTER.ALL)}
        />
      );
    }

    return (
      <CatalogGrid>
        {visibleShows.map((show) => (
          <AnimeCard
            key={show.id}
            show={show}
            catalogLayout={catalogLayout}
            onOpenAnime={onOpenAnime}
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
      {/* Header (non-catalog mode, e.g. home tab) */}
      {!catalogLayout && (
        <CatalogPageHeader title={heading} subtitle={subtitle}>
          <CatalogSearchForm
            placeholder="Search anime..."
            searchQuery={searchQuery}
            onSearch={onSearchAnime}
          />
          <CatalogBackHomeButton onClick={onBackHome} />
        </CatalogPageHeader>
      )}

      {/* Filter pills (above genre pills) */}
      {(catalogLayout || !searchQuery) && (
        <CatalogSortBar
          refine={refine}
          activeSort={activeFilter}
          ariaLabel="Filter anime"
          countText={countText}
          rightSlot={toolbarRight}
          catalogLayout={catalogLayout}
          canClear={canClearFilters ?? activeFilter !== ANIME_FILTER.ALL}
          onSortChange={onSelectFilter}
          onClearFilters={
            onClearFilters ?? (() => onSelectFilter(ANIME_FILTER.ALL))
          }
        />
      )}

      {genreBar && <div className="mb-3 sm:mb-4">{genreBar}</div>}

      {/* Top pagination */}
      {showPagination && currentPage && onPageChange && (
        <Pagination
          currentPage={currentPage}
          hasMore={hasMore}
          totalPages={totalPages}
          loading={loading}
          onPageChange={onPageChange}
          className="my-4"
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
