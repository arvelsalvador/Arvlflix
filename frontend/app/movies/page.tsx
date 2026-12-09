"use client";

import { useRef } from "react";
import Navbar from "@/components/Navbar";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import { useMoviesController } from "@/features/movies/controller/useMoviesController";
import { MOVIE_GENRES } from "@/features/movies/model/constants";
import MovieGridView from "@/features/movies/view/MovieGrid";
import CatalogGenreBar from "@/features/shared/catalog/view/CatalogGenreBar";
import CatalogHeader from "@/features/shared/catalog/view/CatalogHeader";

export default function MoviesPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const controller = useMoviesController();

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      <Navbar
        activeTab="movies"
        myListCount={controller.myListCount}
        onSelectTab={controller.handleSelectTab}
      />

      <main className="animate-arvl-page-in relative z-20 flex-1 pt-2.5 sm:pt-5">
        <div className="w-full max-w-[1460px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20">
          {/* Catalog heading, search, and genre filter */}
          <section className="w-full pb-3 sm:pb-5">
            <CatalogHeader
              title="Movies"
              searchTitle="Search Movies"
              subtitle="Top picks ready to stream"
              searchKind="movie"
              helpVariant="movies-catalog"
              searchInput={controller.searchInput}
              submittedQuery={controller.submittedQuery}
              onSearchInputChange={controller.setSearchInput}
              onSearchSubmit={controller.handleSearchSubmit}
              onSearchExecute={controller.submitSearch}
              onClearSearch={controller.handleClearSearch}
              onSelectSuggestion={controller.handleSuggestionSelect}
            />

            <CatalogGenreBar
              genres={MOVIE_GENRES}
              activeGenre={controller.activeGenre}
              isSearchActive={Boolean(controller.submittedQuery)}
              ariaLabel="Movie genres"
              onSelectGenre={controller.handleSelectGenre}
            />
          </section>

          <MovieGridView
            title="Movies"
            subtitle=""
            visibleMovies={controller.visibleMovies}
            totalCount={controller.moviesCount}
            activeSort={controller.activeSort}
            canClearFilters={controller.hasActiveFilters}
            onSortChange={controller.handleSortChange}
            onClearFilters={controller.handleClearFilters}
            loading={controller.loading}
            error={controller.error}
            emptyMessage={controller.emptyMessage}
            showBackHome
            catalogLayout
            currentPage={controller.currentPage}
            hasMore={controller.hasMore}
            totalPages={controller.totalPages}
            onPageChange={controller.handlePageChange}
            isInMyList={controller.isInMyList}
            onPlay={controller.handleOpenMovie}
            onToggleMyList={controller.toggleMyList}
            onPrefetch={controller.handlePrefetchMovie}
            onBackHome={controller.handleBackHome}
          />
        </div>
      </main>
    </div>
  );
}
