"use client";

import { useRef } from "react";
import Navbar from "@/components/Navbar";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import { useAnimeController } from "@/features/anime/controller/useAnimeController";
import {
  ANIME_GENRES,
  DEFAULT_ANIME_GENRE,
} from "@/features/anime/model/constants";
import AnimeGridView from "@/features/anime/view/AnimeGrid";
import CatalogGenreBar from "@/features/shared/catalog/view/CatalogGenreBar";
import CatalogHeader, {
  CatalogSearchControls,
} from "@/features/shared/catalog/view/CatalogHeader";

export default function AnimePage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const controller = useAnimeController();

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      <Navbar
        activeTab="anime"
        myListCount={controller.myListCount}
        onSelectTab={controller.handleSelectTab}
      />

      <main className="animate-arvl-page-in relative z-20 flex-1 pt-2.5 sm:pt-5">
        <div className="w-full max-w-[1460px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20">
          {/* Catalog heading and search */}
          <section className="w-full pb-1 sm:pb-2">
            <CatalogHeader
              title="Anime"
              searchTitle="Search Anime"
              subtitle="Top anime ready to stream"
              hideSearch
              searchKind="anime"
              helpVariant="anime-catalog"
              searchPlaceholder="Search anime..."
              searchInput={controller.searchInput}
              submittedQuery={controller.submittedQuery}
              onSearchInputChange={controller.setSearchInput}
              onSearchSubmit={controller.handleSearchSubmit}
              onSearchExecute={controller.submitSearch}
              onClearSearch={controller.handleClearSearch}
              onSelectSuggestion={controller.handleOpenAnime}
            />
          </section>

          <AnimeGridView
            toolbarRight={
              <CatalogSearchControls
                searchKind="anime"
                helpVariant="anime-catalog"
                searchPlaceholder="Search anime..."
                searchInput={controller.searchInput}
                submittedQuery={controller.submittedQuery}
                onSearchInputChange={controller.setSearchInput}
                onSearchSubmit={controller.handleSearchSubmit}
                onSearchExecute={controller.submitSearch}
                onClearSearch={controller.handleClearSearch}
                onSelectSuggestion={controller.handleOpenAnime}
              />
            }
            genreBar={
              <CatalogGenreBar
                genres={ANIME_GENRES}
                activeGenre={controller.activeGenre}
                isSearchActive={Boolean(controller.submittedQuery)}
                ariaLabel="Anime genres"
                onSelectGenre={controller.handleSelectGenre}
              />
            }
            visibleShows={controller.visibleShows}
            totalCount={controller.showsCount}
            loading={controller.loading}
            error={controller.error}
            searchQuery={controller.submittedQuery}
            activeGenre={
              controller.activeGenre === DEFAULT_ANIME_GENRE
                ? undefined
                : controller.activeGenre
            }
            activeFilter={controller.activeFilter}
            catalogLayout
            currentPage={controller.currentPage}
            hasMore={controller.hasMore}
            totalPages={controller.totalPages}
            canClearFilters={controller.hasActiveFilters}
            onPageChange={controller.handlePageChange}
            onSelectFilter={controller.handleSelectFilter}
            onClearFilters={controller.handleClearFilters}
            onSearchAnime={controller.handleSearchAnime}
            onOpenAnime={controller.handleOpenAnime}
            onBackHome={controller.handleBackHome}
          />
        </div>
      </main>
    </div>
  );
}
