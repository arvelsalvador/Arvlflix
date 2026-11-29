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
import ContinueWatchingRow from "@/components/ContinueWatchingRow";
import TopTenRow from "@/components/TopTenRow";
import TrendingBento from "@/components/TrendingBento";
import NewReleasesRow from "@/components/NewReleasesRow";
import MovieGrid from "@/components/MovieGrid";
import SeriesGrid from "@/components/SeriesGrid";
import AnimeGrid, { type AnimeFilter } from "@/components/AnimeGrid";
import { useMyList } from "@/lib/myList";
import { useContinueWatching } from "@/lib/continueWatching";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [activeGenres, setActiveGenres] = useState<string[]>([]);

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

  // Shared My List & Continue Watching stores
  const { myList, isInMyList, toggleMyList } = useMyList();
  const { items: continueWatchingItems, remove: removeContinueWatchingItem } =
    useContinueWatching();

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
    setActiveGenres([]);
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

  const loadGenresMovies = useCallback(async (genres: string[]) => {
    if (genres.length === 0) {
      setActiveGenres([]);
      setBrowseError(null);
      setBrowseMovies([]);
      return;
    }

    setActiveTab("home");
    setSubmittedQuery(null);
    setActiveGenres(genres);
    setBrowseLoading(true);
    setBrowseError(null);
    setBrowseMovies([]);

    try {
      const responses = await Promise.all(
        genres.map(async (g) => {
          const res = await fetch(
            `/api/movies?genre=${encodeURIComponent(g)}&limit=24`
          );
          const data = await res.json();
          return res.ok && Array.isArray(data) ? (data as Movie[]) : [];
        })
      );

      // Deduplicate by movie id and prioritize movies matching all selected genres
      const byId = new Map<number, Movie>();
      for (const list of responses) {
        for (const movie of list) {
          if (!byId.has(movie.id)) byId.set(movie.id, movie);
        }
      }

      const lowerGenres = genres.map((g) => g.toLowerCase());
      const allMovies = Array.from(byId.values());
      const exactMatches = allMovies.filter((m) => {
        const movieGenres = (m.genres || []).map((g) => g.toLowerCase());
        return lowerGenres.every((g) => movieGenres.includes(g));
      });

      setBrowseMovies(exactMatches.length > 0 ? exactMatches : allMovies);
    } catch {
      setBrowseError(`Network error while loading ${genres.join(" + ")} movies.`);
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
        void loadGenresMovies([genreParam]);
      } else if (tabParam === "movies") {
        router.replace("/movies");
      } else if (tabParam === "series") {
        router.replace("/series");
      } else if (tabParam === "anime") {
        router.replace("/anime");
      } else if (tabParam === "mylist") {
        setActiveTab("mylist");
      }

      if (focusSearch === "1") {
        searchInputRef.current?.focus();
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadGenresMovies, router]);

  const handleSelectTab = async (tab: NavTab) => {
    if (tab === "movies") {
      router.push("/movies");
      return;
    }
    if (tab === "series") {
      router.push("/series");
      return;
    }
    if (tab === "anime") {
      router.push("/anime");
      return;
    }

    setActiveTab(tab);
    setSubmittedQuery(null);
    setActiveGenres([]);
    setBrowseError(null);
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      resetToHome();
      return;
    }

    setActiveTab("home");
    setActiveGenres([]);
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

  const handleToggleGenre = async (genre: string) => {
    const exists = activeGenres.includes(genre);
    const next = exists
      ? activeGenres.filter((g) => g !== genre)
      : [...activeGenres, genre];

    if (next.length === 0) {
      resetToHome();
      return;
    }
    await loadGenresMovies(next);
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

  const showingSearchOrGenre = Boolean(submittedQuery || activeGenres.length > 0);

  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col">
      {/* Unified Atmospheric Header + Hero Stage */}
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
          activeGenres={activeGenres}
          filteredCount={browseMovies.length}
          filterLoading={browseLoading && activeGenres.length > 0}
          searchInputRef={searchInputRef}
          onQueryChange={setQuery}
          onSearchSubmit={handleSearch}
          onToggleGenre={handleToggleGenre}
          onClearGenres={resetToHome}
        />
      </div>

      {/* Main Content Area */}
      <main className="relative z-20 flex-1">
        {/* Active Search or Genre Filter View */}
        {showingSearchOrGenre ? (
          <MovieGrid
            title={
              submittedQuery
                ? `Search results for "${submittedQuery}"`
                : `${activeGenres.join(" + ")} Movies`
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
                : `No ${activeGenres.join(" + ")} movies were found right now.`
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
              <div className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pb-6">
                <div className="rounded-2xl bg-red-500/10 border border-red-500/25 px-5 py-4 text-sm text-red-300">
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

      {/* Minimal Modern Footer */}
      <footer className="relative z-20 border-t border-white/[0.06] mt-4">
        <div className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-[family-name:var(--font-poppins)] text-base font-bold tracking-tight">
              <span className="text-white">Arvl</span>
              <span className="bg-gradient-to-r from-[#4F8BFF] to-[#7BA6FF] bg-clip-text text-transparent">
                Flix
              </span>
            </span>
            <span className="text-white/15">·</span>
            <span className="text-xs text-slate-400">
              by Marc Arvel L. Salvador
            </span>
          </div>

          <div className="flex items-center gap-5 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => handleSelectTab("home")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab("movies")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab("series")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Series
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab("anime")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Anime
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab("mylist")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              My List
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
