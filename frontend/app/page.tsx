"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import TopTenRow from "@/components/TopTenRow";
import TrendingBento from "@/components/TrendingBento";
import NewReleasesRow from "@/components/NewReleasesRow";
import MovieGrid from "@/components/MovieGrid";
import SeriesGrid from "@/components/SeriesGrid";
import AnimeGrid, { type AnimeFilter } from "@/components/AnimeGrid";
import { useMyList } from "@/lib/myList";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [activeGenre, setActiveGenre] = useState<string | null>(null);

  // Home discovery feeds (Top 10 movies + Top 10 series + Trending + New releases)
  const [topTen, setTopTen] = useState<Movie[]>([]);
  const [topTenSeries, setTopTenSeries] = useState<SeriesShow[]>([]);
  const [topTenSeriesLoading, setTopTenSeriesLoading] = useState(true);
  const [trending, setTrending] = useState<Movie[]>([]);
  const [newReleases, setNewReleases] = useState<Movie[]>([]);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  // Search / Genre / Popular Movies results
  const [browseMovies, setBrowseMovies] = useState<Movie[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);

  // TV Series catalog state
  const [seriesList, setSeriesList] = useState<SeriesShow[]>([]);
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [seriesSearchQuery, setSeriesSearchQuery] = useState("");

  // Anime catalog state
  const [animeList, setAnimeList] = useState<AnimeShow[]>([]);
  const [animeLoading, setAnimeLoading] = useState(false);
  const [animeError, setAnimeError] = useState<string | null>(null);
  const [animeSearchQuery, setAnimeSearchQuery] = useState("");
  const [animeFilter, setAnimeFilter] = useState<AnimeFilter>("bypopularity");

  // Shared My List store
  const { myList, isInMyList, toggleMyList } = useMyList();

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Load initial Home discovery feeds (Top 10 + Trending + New releases)
  useEffect(() => {
    let active = true;

    const loadHomeFeed = async () => {
      setHomeLoading(true);
      setHomeError(null);
      try {
        const res = await fetch("/api/movies?category=home");
        const data = (await res.json()) as HomeFeedResponse & { error?: string };

        if (!active) return;

        if (!res.ok) {
          setHomeError(data?.error || "Could not load featured movies.");
          return;
        }

        setTopTen(Array.isArray(data.topTen) ? data.topTen : []);
        setTrending(Array.isArray(data.trending) ? data.trending : []);
        setNewReleases(Array.isArray(data.newReleases) ? data.newReleases : []);
      } catch {
        if (active) {
          setHomeError("Network error while loading featured movies.");
        }
      } finally {
        if (active) {
          setHomeLoading(false);
        }
      }
    };

    const loadHomeSeries = async () => {
      setTopTenSeriesLoading(true);
      try {
        const res = await fetch("/api/series?limit=10");
        const data = await res.json();
        if (!active) return;
        if (res.ok && Array.isArray(data)) {
          setTopTenSeries(data);
        }
      } catch {
        // silently ignore series feed failure so movies still render
      } finally {
        if (active) {
          setTopTenSeriesLoading(false);
        }
      }
    };

    loadHomeFeed();
    loadHomeSeries();
    return () => {
      active = false;
    };
  }, []);

  const resetToHome = useCallback(() => {
    setActiveTab("home");
    setSubmittedQuery(null);
    setActiveGenre(null);
    setBrowseError(null);
    setBrowseMovies([]);
  }, []);

  const loadPopularMovies = useCallback(async () => {
    setBrowseLoading(true);
    setBrowseError(null);
    setBrowseMovies([]);
    try {
      const res = await fetch("/api/movies?category=popular&limit=25");
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) {
        setBrowseError(data?.error || "Failed to load popular movies.");
        return;
      }
      setBrowseMovies(data);
    } catch {
      setBrowseError("Network error while loading movies.");
    } finally {
      setBrowseLoading(false);
    }
  }, []);

  const loadGenreMovies = useCallback(async (genre: string) => {
    setActiveTab("home");
    setSubmittedQuery(null);
    setActiveGenre(genre);
    setBrowseLoading(true);
    setBrowseError(null);
    setBrowseMovies([]);

    try {
      const res = await fetch(
        `/api/movies?genre=${encodeURIComponent(genre)}&limit=20`
      );
      const data = await res.json();

      if (!res.ok || !Array.isArray(data)) {
        setBrowseError(data?.error || `Failed to load ${genre} movies.`);
        return;
      }

      setBrowseMovies(data);
    } catch {
      setBrowseError(`Network error while loading ${genre} movies.`);
    } finally {
      setBrowseLoading(false);
    }
  }, []);

  const loadSeriesCatalog = useCallback(async (searchTerm = "") => {
    setSeriesSearchQuery(searchTerm);
    setSeriesLoading(true);
    setSeriesError(null);
    try {
      const url = searchTerm
        ? `/api/series?q=${encodeURIComponent(searchTerm)}&limit=25`
        : "/api/series?limit=25";
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) {
        setSeriesError(data?.error || "Failed to load TV series.");
        return;
      }
      setSeriesList(data);
    } catch {
      setSeriesError("Network error while loading TV series.");
    } finally {
      setSeriesLoading(false);
    }
  }, []);

  const loadAnimeCatalog = useCallback(
    async (searchTerm = "", filter: AnimeFilter = "bypopularity") => {
      setAnimeSearchQuery(searchTerm);
      setAnimeFilter(filter);
      setAnimeLoading(true);
      setAnimeError(null);
      try {
        const url = searchTerm
          ? `/api/anime?q=${encodeURIComponent(searchTerm)}&limit=25`
          : `/api/anime?filter=${encodeURIComponent(filter)}&limit=25`;
        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok || !Array.isArray(data)) {
          setAnimeError(data?.error || "Failed to load anime catalog.");
          return;
        }
        setAnimeList(data);
      } catch {
        setAnimeError("Network error while loading anime.");
      } finally {
        setAnimeLoading(false);
      }
    },
    []
  );

  // Support deep links from the movie detail page (?tab=..., ?genre=..., ?focusSearch=1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as NavTab | null;
    const genreParam = params.get("genre");
    const focusSearch = params.get("focusSearch");

    const timer = window.setTimeout(() => {
      if (genreParam) {
        void loadGenreMovies(genreParam);
      } else if (
        tabParam === "movies" ||
        tabParam === "series" ||
        tabParam === "anime" ||
        tabParam === "mylist"
      ) {
        setActiveTab(tabParam);
        if (tabParam === "movies") {
          void loadPopularMovies();
        } else if (tabParam === "series") {
          void loadSeriesCatalog();
        } else if (tabParam === "anime") {
          void loadAnimeCatalog();
        }
      }

      if (focusSearch === "1") {
        searchInputRef.current?.focus();
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadGenreMovies, loadPopularMovies, loadSeriesCatalog, loadAnimeCatalog]);

  const handleSelectTab = async (tab: NavTab) => {
    setActiveTab(tab);
    setSubmittedQuery(null);
    setActiveGenre(null);
    setBrowseError(null);

    if (tab === "movies") {
      await loadPopularMovies();
    } else if (tab === "series") {
      await loadSeriesCatalog(seriesSearchQuery);
    } else if (tab === "anime") {
      await loadAnimeCatalog(animeSearchQuery, animeFilter);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      resetToHome();
      return;
    }

    setActiveTab("home");
    setActiveGenre(null);
    setSubmittedQuery(trimmed);
    setBrowseLoading(true);
    setBrowseError(null);
    setBrowseMovies([]);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok || !Array.isArray(data)) {
        setBrowseError(data?.error || "Failed to fetch movies.");
        return;
      }

      setBrowseMovies(data);
    } catch {
      setBrowseError("Network error while searching for movies.");
    } finally {
      setBrowseLoading(false);
    }
  };

  const handleSelectGenre = async (genre: string) => {
    if (activeGenre === genre && activeTab === "home" && !submittedQuery) {
      resetToHome();
      return;
    }
    await loadGenreMovies(genre);
  };

  const handleSearchIconClick = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 150);
  };

  // Navigate to dedicated movie watch page instead of playing inline
  const handleOpenMovie = useCallback(
    (movie: Movie) => {
      try {
        window.sessionStorage.setItem(
          `arvlflix_movie_${movie.id}`,
          JSON.stringify(movie)
        );
      } catch {
        // ignore storage errors
      }
      router.push(`/movie/${movie.id}`);
    },
    [router]
  );

  // Navigate to dedicated series watch page
  const handleOpenSeries = useCallback(
    (show: SeriesShow) => {
      try {
        window.sessionStorage.setItem(
          `arvlflix_series_${show.id}`,
          JSON.stringify(show)
        );
      } catch {
        // ignore storage errors
      }
      router.push(`/series/${show.id}`);
    },
    [router]
  );

  // Navigate to dedicated anime watch page
  const handleOpenAnime = useCallback(
    (show: AnimeShow) => {
      try {
        window.sessionStorage.setItem(
          `arvlflix_anime_${show.id}`,
          JSON.stringify(show)
        );
      } catch {
        // ignore storage errors
      }
      router.push(`/anime/${show.id}`);
    },
    [router]
  );

  const showingSearchOrGenre = Boolean(submittedQuery || activeGenre);

  return (
    <div className="min-h-screen bg-[#080A12] text-white flex flex-col">
      {/* Unified Atmospheric Header + Hero Stage */}
      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_75%_at_76%_36%,rgba(37,99,235,0.22),rgba(124,58,237,0.10)_46%,transparent_75%)]"
        />

        <Navbar
          activeTab={activeTab}
          myListCount={myList.length}
          onSelectTab={handleSelectTab}
          onSearchIconClick={handleSearchIconClick}
        />

        <HeroSection
          query={query}
          loading={browseLoading && Boolean(submittedQuery)}
          activeGenre={activeGenre}
          searchInputRef={searchInputRef}
          onQueryChange={setQuery}
          onSearchSubmit={handleSearch}
          onSelectGenre={handleSelectGenre}
        />

        {/* Smooth blend into the content canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 bg-gradient-to-t from-[#080A12] via-[#080A12]/80 to-transparent"
        />
      </div>

      {/* Main Content Area */}
      <main className="relative z-20 flex-1 -mt-4 lg:-mt-6">
        {/* Active Search or Genre Filter View */}
        {showingSearchOrGenre ? (
          <MovieGrid
            title={
              submittedQuery
                ? `Search results for "${submittedQuery}"`
                : `${activeGenre} Movies`
            }
            subtitle={
              browseLoading
                ? "Fetching movies..."
                : `${browseMovies.length} title${browseMovies.length === 1 ? "" : "s"} available to stream`
            }
            movies={browseMovies}
            loading={browseLoading}
            error={browseError}
            emptyMessage={
              submittedQuery
                ? `No movies matched "${submittedQuery}". Try another title.`
                : `No ${activeGenre} movies were found right now.`
            }
            playingMovieId={null}
            streamLoading={false}
            showBackHome
            isInMyList={isInMyList}
            onPlay={handleOpenMovie}
            onToggleMyList={toggleMyList}
            onBackHome={resetToHome}
          />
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
            onSearchSeries={(q) => void loadSeriesCatalog(q)}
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
            onSelectFilter={(f) => void loadAnimeCatalog("", f)}
            onSearchAnime={(q) => void loadAnimeCatalog(q, animeFilter)}
            onOpenAnime={handleOpenAnime}
            onBackHome={resetToHome}
          />
        ) : activeTab === "mylist" ? (
          <MovieGrid
            title="My List"
            subtitle={
              myList.length > 0
                ? `${myList.length} saved movie${myList.length === 1 ? "" : "s"}`
                : "Bookmark movies to watch later"
            }
            movies={myList}
            loading={false}
            error={null}
            emptyMessage="Your list is empty. Click the bookmark icon on any movie card to save it here."
            playingMovieId={null}
            streamLoading={false}
            showBackHome
            isInMyList={isInMyList}
            onPlay={handleOpenMovie}
            onToggleMyList={toggleMyList}
            onBackHome={resetToHome}
          />
        ) : (
          /* Default Home Discovery View: Top 10 + Trending Bento + New Releases */
          <>
            {homeError && (
              <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-6">
                <div className="rounded-2xl bg-red-500/10 border border-red-500/25 px-5 py-4 text-sm text-red-300">
                  {homeError}
                </div>
              </div>
            )}

            <TopTenRow
              movies={topTen}
              series={topTenSeries}
              moviesLoading={homeLoading}
              seriesLoading={topTenSeriesLoading}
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
    </div>
  );
}
