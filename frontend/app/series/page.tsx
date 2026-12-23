"use client";

import { useRef } from "react";
import Navbar from "@/components/Navbar";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import { useSeriesController } from "@/features/series/controller/useSeriesController";
import {
  DEFAULT_SERIES_GENRE,
  SERIES_GENRES,
} from "@/features/series/model/constants";
import SeriesGridView from "@/features/series/view/SeriesGrid";
import CatalogGenreBar from "@/features/shared/catalog/view/CatalogGenreBar";
import CatalogHeader, {
  CatalogSearchControls,
} from "@/features/shared/catalog/view/CatalogHeader";

export default function SeriesPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const controller = useSeriesController();

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      <Navbar
        activeTab="series"
        myListCount={controller.myListCount}
        onSelectTab={controller.handleSelectTab}
      />

      <main className="animate-arvl-page-in relative z-20 flex-1 pt-2.5 sm:pt-5">
        <div className="w-full max-w-[1460px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20">
          {/* Catalog heading and search */}
          <section className="w-full pb-1 sm:pb-2">
            <CatalogHeader
              title="Series"
              searchTitle="Search Series"
              subtitle="Top shows ready to stream"
              hideSearch
              searchKind="series"
              helpVariant="series-catalog"
              searchPlaceholder="Search series..."
              searchInput={controller.searchInput}
              submittedQuery={controller.submittedQuery}
              onSearchInputChange={controller.setSearchInput}
              onSearchSubmit={controller.handleSearchSubmit}
              onSearchExecute={controller.submitSearch}
              onClearSearch={controller.handleClearSearch}
              onSelectSuggestion={controller.handleOpenSeries}
            />
          </section>

          <SeriesGridView
            toolbarRight={
              <CatalogSearchControls
                searchKind="series"
                helpVariant="series-catalog"
                searchPlaceholder="Search series..."
                searchInput={controller.searchInput}
                submittedQuery={controller.submittedQuery}
                onSearchInputChange={controller.setSearchInput}
                onSearchSubmit={controller.handleSearchSubmit}
                onSearchExecute={controller.submitSearch}
                onClearSearch={controller.handleClearSearch}
                onSelectSuggestion={controller.handleOpenSeries}
              />
            }
            genreBar={
              <CatalogGenreBar
                genres={SERIES_GENRES}
                activeGenre={controller.activeGenre}
                isSearchActive={Boolean(controller.submittedQuery)}
                ariaLabel="Series genres"
                onSelectGenre={controller.handleSelectGenre}
              />
            }
            visibleShows={controller.visibleShows}
            totalCount={controller.showsCount}
            activeSort={controller.activeSort}
            loading={controller.loading}
            error={controller.error}
            searchQuery={controller.submittedQuery}
            activeGenre={
              controller.activeGenre === DEFAULT_SERIES_GENRE
                ? undefined
                : controller.activeGenre
            }
            catalogLayout
            currentPage={controller.currentPage}
            hasMore={controller.hasMore}
            totalPages={controller.totalPages}
            canClearFilters={controller.hasActiveFilters}
            onSortChange={controller.handleSortChange}
            onClearFilters={controller.handleClearFilters}
            onPageChange={controller.handlePageChange}
            onSearchSeries={controller.handleSearchSeries}
            onOpenSeries={controller.handleOpenSeries}
            onBackHome={controller.handleBackHome}
          />
        </div>
      </main>
    </div>
  );
}
