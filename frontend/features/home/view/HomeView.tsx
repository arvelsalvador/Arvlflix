"use client";

import { useRef, ViewTransition } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import LiveSportsIndicator from "@/components/LiveSportsIndicator";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import ContinueWatchingRow from "@/components/ContinueWatchingRow";
import TopTenRow from "@/components/TopTenRow";
import TrendingBento from "@/components/TrendingBento";
import NewReleasesRow from "@/components/NewReleasesRow";
import MovieGrid from "@/features/movies/view/MovieGridContainer";
import SeriesGrid from "@/features/series/view/SeriesGridContainer";
import SeriesCard from "@/features/series/view/SeriesCard";
import AnimeGrid from "@/features/anime/view/AnimeGridContainer";
import AnimeCard from "@/features/anime/view/AnimeCard";
import CatalogBackHomeButton from "@/features/shared/catalog/view/CatalogBackHomeButton";
import CatalogGrid from "@/features/shared/catalog/view/CatalogGrid";
import CatalogPageHeader from "@/features/shared/catalog/view/CatalogPageHeader";
import type { HomeController } from "@/features/home/controller/useHomeController";
import { getUiVisibility, useAppContext } from "@/lib/appContext";
import { useDeviceType } from "@/lib/deviceDetection";

interface HomeViewProps {
  controller: HomeController;
}

export default function HomeView({ controller }: HomeViewProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const appContext = useAppContext();
  const deviceType = useDeviceType();
  const { showGetTvAppLink } = getUiVisibility(appContext, deviceType);
  const {
    activeTab,
    query,
    submittedQuery,
    activeGenres,
    topTen,
    topTenSeries,
    topTenSeriesLoading,
    topTenAnime,
    topTenAnimeLoading,
    trending,
    newReleases,
    homeLoading,
    homeError,
    browseMovies,
    searchSeriesResults,
    searchAnimeResults,
    browseLoading,
    browseError,
    seriesList,
    seriesLoading,
    seriesError,
    seriesSearchQuery,
    animeList,
    animeLoading,
    animeError,
    animeSearchQuery,
    animeFilter,
    myList,
    isInMyList,
    toggleMyList,
    continueWatchingItems,
    removeContinueWatchingItem,
    searchInputRef,
    showingSearchOrGenre,
    setQuery,
    resetToHome,
    loadSeriesCatalog,
    loadAnimeCatalog,
    handleSelectTab,
    handleSearch,
    handleSearchIconClick,
    handleOpenMovie,
    handleOpenSeries,
    handleOpenAnime,
  } = controller;

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      <div className="relative">
        <Navbar
          activeTab={activeTab}
          myListCount={myList.length}
          onSelectTab={handleSelectTab}
          onSearchIconClick={handleSearchIconClick}
        />
        <HeroSection
          query={query}
          loading={browseLoading && Boolean(submittedQuery)}
          searchInputRef={searchInputRef}
          onQueryChange={setQuery}
          onSearchSubmit={handleSearch}
        />
      </div>

      <ViewTransition
        key={activeTab}
        name="home-main"
        share="auto"
        enter="auto"
        default="none"
      >
        <main className="relative z-20 flex-1">
          {showingSearchOrGenre ? (
            submittedQuery ? (
              (() => {
                const hasMovies = browseMovies.length > 0;
                const hasSeries = searchSeriesResults.length > 0;
                const hasAnime = searchAnimeResults.length > 0;
                const hasAnyResults = hasMovies || hasSeries || hasAnime;

                if (browseLoading || !hasAnyResults) {
                  return (
                    <MovieGrid
                      title={`Search results for "${submittedQuery}"`}
                      subtitle={
                        browseLoading
                          ? "Searching movies, TV series and anime..."
                          : "0 titles available to stream"
                      }
                      movies={browseMovies}
                      loading={browseLoading}
                      error={browseError}
                      emptyMessage={`No movies, TV series, or anime matched "${submittedQuery}". Try another title.`}
                      playingMovieId={null}
                      streamLoading={false}
                      showBackHome
                      isInMyList={isInMyList}
                      onPlay={handleOpenMovie}
                      onToggleMyList={toggleMyList}
                      onBackHome={resetToHome}
                    />
                  );
                }

                return (
                  <div className="space-y-4">
                    {hasMovies && (
                      <MovieGrid
                        title={`Movies matching "${submittedQuery}"`}
                        subtitle={`${browseMovies.length} movie${browseMovies.length === 1 ? "" : "s"} available to stream`}
                        movies={browseMovies}
                        loading={false}
                        error={browseError}
                        emptyMessage={`No movies matched "${submittedQuery}".`}
                        playingMovieId={null}
                        streamLoading={false}
                        showBackHome
                        isInMyList={isInMyList}
                        onPlay={handleOpenMovie}
                        onToggleMyList={toggleMyList}
                        onBackHome={resetToHome}
                      />
                    )}

                    {hasSeries && (
                      <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-12">
                        <CatalogPageHeader
                          title={`TV Series matching "${submittedQuery}"`}
                          subtitle={`${searchSeriesResults.length} series available — pick a show to browse seasons & episodes`}
                        >
                          {!hasMovies && (
                            <CatalogBackHomeButton onClick={resetToHome} />
                          )}
                        </CatalogPageHeader>
                        <CatalogGrid>
                          {searchSeriesResults.map((show) => (
                            <SeriesCard
                              key={show.id}
                              show={show}
                              catalogLayout={false}
                              onOpenSeries={handleOpenSeries}
                            />
                          ))}
                        </CatalogGrid>
                      </section>
                    )}

                    {hasAnime && (
                      <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16">
                        <CatalogPageHeader
                          title={`Anime matching "${submittedQuery}"`}
                          subtitle={`${searchAnimeResults.length} anime title${searchAnimeResults.length === 1 ? "" : "s"} available to stream`}
                        >
                          {!hasMovies && !hasSeries && (
                            <CatalogBackHomeButton onClick={resetToHome} />
                          )}
                        </CatalogPageHeader>
                        <CatalogGrid>
                          {searchAnimeResults.map((show) => (
                            <AnimeCard
                              key={show.id}
                              show={show}
                              catalogLayout={false}
                              onOpenAnime={handleOpenAnime}
                            />
                          ))}
                        </CatalogGrid>
                      </section>
                    )}
                  </div>
                );
              })()
            ) : (
              <MovieGrid
                title={`${activeGenres.join(" + ")} Movies`}
                subtitle={
                  browseLoading
                    ? "Fetching movies..."
                    : `${browseMovies.length} title${browseMovies.length === 1 ? "" : "s"} available to stream`
                }
                movies={browseMovies}
                loading={browseLoading}
                error={browseError}
                emptyMessage={`No ${activeGenres.join(" + ")} movies were found right now.`}
                playingMovieId={null}
                streamLoading={false}
                showBackHome
                isInMyList={isInMyList}
                onPlay={handleOpenMovie}
                onToggleMyList={toggleMyList}
                onBackHome={resetToHome}
              />
            )
          ) : activeTab === "movies" ? (
            <MovieGrid
              title="Popular Movies"
              subtitle="Top-rated movies ready to stream"
              movies={browseMovies}
              loading={browseLoading}
              error={browseError}
              emptyMessage="No movies could be loaded right now."
              playingMovieId={null}
              streamLoading={false}
              showBackHome
              isInMyList={isInMyList}
              onPlay={handleOpenMovie}
              onToggleMyList={toggleMyList}
              onBackHome={resetToHome}
            />
          ) : activeTab === "series" ? (
            <SeriesGrid
              shows={seriesList}
              loading={seriesLoading}
              error={seriesError}
              searchQuery={seriesSearchQuery}
              onSearchSeries={(searchTerm) => void loadSeriesCatalog(searchTerm)}
              onOpenSeries={handleOpenSeries}
              onBackHome={resetToHome}
            />
          ) : activeTab === "anime" ? (
            <AnimeGrid
              shows={animeList}
              loading={animeLoading}
              error={animeError}
              searchQuery={animeSearchQuery}
              activeFilter={animeFilter}
              onSelectFilter={(filter) => void loadAnimeCatalog("", filter)}
              onSearchAnime={(searchTerm) =>
                void loadAnimeCatalog(searchTerm, animeFilter)
              }
              onOpenAnime={handleOpenAnime}
              onBackHome={resetToHome}
            />
          ) : (
            <>
              <LiveSportsIndicator />
              {homeError && (
                <div className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pb-6">
                  <div className="rounded-[var(--arvl-radius-lg)] bg-red-500/10 border-[1.7px] border-red-500/30 px-5 py-4 text-sm text-red-300">
                    {homeError}
                  </div>
                </div>
              )}
              <ContinueWatchingRow
                items={continueWatchingItems}
                onRemove={removeContinueWatchingItem}
              />
              <TopTenRow
                movies={topTen}
                series={topTenSeries}
                moviesLoading={homeLoading}
                seriesLoading={topTenSeriesLoading}
                anime={topTenAnime}
                animeLoading={topTenAnimeLoading}
                onOpenAnime={handleOpenAnime}
                playingMovieId={null}
                streamLoading={false}
                isInMyList={isInMyList}
                onPlayMovie={handleOpenMovie}
                onOpenSeries={handleOpenSeries}
                onToggleMyList={toggleMyList}
              />
              <TrendingBento
                movies={trending}
                loading={homeLoading}
                playingMovieId={null}
                streamLoading={false}
                isInMyList={isInMyList}
                onPlay={handleOpenMovie}
                onToggleMyList={toggleMyList}
              />
              <NewReleasesRow
                movies={newReleases}
                loading={homeLoading}
                playingMovieId={null}
                streamLoading={false}
                isInMyList={isInMyList}
                onPlay={handleOpenMovie}
                onToggleMyList={toggleMyList}
              />
            </>
          )}
        </main>
      </ViewTransition>

      <footer className="relative z-20 border-t-[1.7px] border-[var(--arvl-outline-color)] mt-4">
        <div className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-[family-name:var(--font-poppins)] text-base font-bold tracking-tight">
              <span className="text-white">Arvl</span>
              <span className="bg-gradient-to-r from-[#4F8BFF] to-[#7BA6FF] bg-clip-text text-transparent">
                Flix
              </span>
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            {(["home", "movies", "series", "anime", "sports"] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelectTab(tab)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              )
            )}
            {showGetTvAppLink && (
              <Link
                href="/tv-app"
                className="text-slate-400 hover:text-emerald-300 transition-colors"
              >
                Get the TV app
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
