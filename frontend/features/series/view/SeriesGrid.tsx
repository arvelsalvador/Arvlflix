"use client";

import type { ReactNode } from "react";
import type { SeriesShow } from "@/types/series";
import Pagination from "@/components/Pagination";
import { SERIES_SORT } from "@/features/series/model/constants";
import type { SeriesSort } from "@/features/series/model/types";
import CatalogBackHomeButton from "@/features/shared/catalog/view/CatalogBackHomeButton";
import CatalogEmptyState from "@/features/shared/catalog/view/CatalogEmptyState";
import CatalogErrorBanner from "@/features/shared/catalog/view/CatalogErrorBanner";
import CatalogGrid from "@/features/shared/catalog/view/CatalogGrid";
import CatalogGridSkeleton from "@/features/shared/catalog/view/CatalogGridSkeleton";
import CatalogPageHeader from "@/features/shared/catalog/view/CatalogPageHeader";
import CatalogSearchForm from "@/features/shared/catalog/view/CatalogSearchForm";
import CatalogSortBar from "@/features/shared/catalog/view/CatalogSortBar";
import { useCatalogRefine } from "@/features/shared/catalog/model/useCatalogRefine";
import SeriesCard from "./SeriesCard";

export interface SeriesGridViewProps {
  genreBar?: ReactNode;
  toolbarRight?: ReactNode;
  visibleShows: SeriesShow[];
  totalCount: number;
  activeSort: SeriesSort;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  catalogLayout?: boolean;
  currentPage?: number;
  hasMore?: boolean;
  totalPages?: number;
  canClearFilters?: boolean;
  onSortChange: (sort: SeriesSort) => void;
  onClearFilters?: () => void;
  onPageChange?: (page: number) => void;
  onSearchSeries: (query: string) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onBackHome: () => void;
}

export default function SeriesGridView({
  genreBar,
  toolbarRight,
  visibleShows: baseVisibleShows,
  totalCount,
  activeSort,
  loading,
  error,
  searchQuery,
  activeGenre,
  catalogLayout = false,
  currentPage,
  hasMore = false,
  totalPages,
  canClearFilters,
  onSortChange,
  onClearFilters,
  onPageChange,
  onSearchSeries,
  onOpenSeries,
  onBackHome,
}: SeriesGridViewProps) {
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
    activeSort === SERIES_SORT.ALL || visibleShows.length === totalCount
      ? `${visibleShows.length} title${visibleShows.length === 1 ? "" : "s"}`
      : `${visibleShows.length} of ${totalCount} titles`;

  let heading = "Popular TV Series";
  if (searchQuery) {
    heading = `TV Series matching "${searchQuery}"`;
  } else if (activeGenre) {
    heading = `${activeGenre} Series`;
  }

  const subtitle = loading
    ? "Loading TV series..."
    : `${totalCount} series available — pick a show to browse seasons & episodes`;

  const renderContent = () => {
    if (loading) return <CatalogGridSkeleton compactMeta />;

    if (totalCount === 0) {
      if (error) return null;
      return (
        <CatalogEmptyState
          message={
            searchQuery
              ? `No TV series matched "${searchQuery}". Try another title.`
              : "No TV series could be loaded right now."
          }
        />
      );
    }

    if (visibleShows.length === 0) {
      return (
        <CatalogEmptyState
          message="No TV series match this filter."
          actionLabel="Show all series"
          actionVariant="secondary"
          onAction={() => onSortChange(SERIES_SORT.ALL)}
        />
      );
    }

    return (
      <CatalogGrid>
        {visibleShows.map((show) => (
          <SeriesCard
            key={show.id}
            show={show}
            catalogLayout={catalogLayout}
            onOpenSeries={onOpenSeries}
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
        <CatalogPageHeader title={heading} subtitle={subtitle}>
          <CatalogSearchForm
            placeholder="Search TV series..."
            searchQuery={searchQuery}
            onSearch={onSearchSeries}
          />
          <CatalogBackHomeButton onClick={onBackHome} />
        </CatalogPageHeader>
      )}

      {/* Sort / Filter bar */}
      {(catalogLayout || (!loading && totalCount > 0)) && (
        <CatalogSortBar
          refine={refine}
          activeSort={activeSort}
          ariaLabel="Filter series"
          countText={!loading && totalCount > 0 ? countText : undefined}
          rightSlot={toolbarRight}
          catalogLayout={catalogLayout}
          canClear={canClearFilters ?? activeSort !== SERIES_SORT.ALL}
          onSortChange={onSortChange}
          onClearFilters={onClearFilters ?? (() => onSortChange(SERIES_SORT.ALL))}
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
