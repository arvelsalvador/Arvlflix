"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import MovieGrid from "@/components/MovieGrid";
import { useMyList } from "@/lib/myList";
import type { Movie } from "@/types/movie";

type MovieSort = "all" | "newest" | "popular" | "favorites";

const MOVIE_GENRES = [
  "All",
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Horror",
  "Romance",
  "Adventure",
  "Animation",
  "Crime",
  "Fantasy",
] as const;

export default function MoviesPage() {
  const router = useRouter();
  const { myList, isInMyList, toggleMyList } = useMyList();

  const [activeGenre, setActiveGenre] = useState<string>("All");
  const [activeSort, setActiveSort] = useState<MovieSort>("all");
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMovies = useCallback(
    async (genre: string, query: string, page = 1, sort: MovieSort = "all") => {
      setLoading(true);
      setError(null);
      try {
        const url = query
          ? `/api/search?q=${encodeURIComponent(query)}&page=${page}`
          : genre !== "All"
            ? `/api/movies?genre=${encodeURIComponent(genre)}&limit=36&page=${page}`
            : `/api/movies?category=${sort === "newest" ? "latest" : sort === "popular" ? "popular" : "all"}&limit=36&page=${page}`;

        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok || !Array.isArray(data)) {
          setError(data?.error || "Failed to load movies.");
          setMovies([]);
          setHasMore(false);
          return;
        }
        setMovies(data);
        setHasMore(data.length >= (query ? 18 : 24));
      } catch {
        setError("Network error while loading movies.");
        setMovies([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const syncUrl = (genre: string, page: number) => {
    const params = new URLSearchParams();
    if (genre !== "All") params.set("genre", genre);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/movies?${qs}` : "/movies");
  };

  useEffect(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const genreParam = params?.get("genre")?.trim();
    const sortParam = params?.get("sort");
    const initialSort: MovieSort =
      sortParam === "latest" || sortParam === "newest"
        ? "newest"
        : sortParam === "popular" || sortParam === "favorites"
          ? sortParam
          : "all";
    const pageParam = Number(params?.get("page"));
    const initialPage =
      Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
    const initialGenre =
      genreParam &&
      MOVIE_GENRES.some((g) => g.toLowerCase() === genreParam.toLowerCase())
        ? MOVIE_GENRES.find(
            (g) => g.toLowerCase() === genreParam.toLowerCase()
          )!
        : "All";

    setActiveGenre(initialGenre);
    setActiveSort(initialSort);
    setCurrentPage(initialPage);
    void loadMovies(initialGenre, "", initialPage, initialSort);
  }, [loadMovies]);

  const handleSelectGenre = (genre: string) => {
    setActiveGenre(genre);
    setSubmittedQuery("");
    setActiveSort("all");
    setSearchInput("");
    setCurrentPage(1);
    syncUrl(genre, 1);
    void loadMovies(genre, "", 1, "all");
  };

  const handleSortChange = (sort: MovieSort) => {
    setActiveSort(sort);
    setCurrentPage(1);
    if (sort !== "favorites") {
      void loadMovies(activeGenre, "", 1, sort);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setSubmittedQuery(trimmed);
    setActiveSort("all");
    setCurrentPage(1);
    if (!trimmed) {
      syncUrl(activeGenre, 1);
      void loadMovies(activeGenre, "", 1);
      return;
    }
    syncUrl("All", 1);
    void loadMovies("All", trimmed, 1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (!submittedQuery) {
      syncUrl(activeGenre, page);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    void loadMovies(submittedQuery ? "All" : activeGenre, submittedQuery, page, activeSort);
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies") router.push("/movies");
    else if (tab === "series") router.push("/series");
    else if (tab === "anime") router.push("/anime");
    else if (tab === "mylist") router.push("/?tab=mylist");
  };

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

  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col">
      <Navbar
        activeTab="movies"
        myListCount={myList.length}
        onSelectTab={handleSelectTab}
      />

      <main className="relative z-20 flex-1 pt-4 sm:pt-5">
        <div className="w-full max-w-[1460px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20">
        {/* Catalog heading, search, and genre filter */}
        <section className="w-full pb-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="font-[family-name:var(--font-poppins)] text-[30px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
                {submittedQuery ? "Search Movies" : "Movies"}
              </h1>
              <p className="mt-2 text-[13px] text-slate-400 sm:text-sm">
                {submittedQuery
                  ? `Results matching "${submittedQuery}"`
                  : "Top picks ready to stream"}
              </p>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2 md:w-[420px]"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search movies..."
                className="min-w-0 flex-1 h-[46px] rounded-[10px] bg-white/[0.06] border border-white/[0.08] px-4 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2F6BFF]/70"
              />
              <button
                type="submit"
                className="h-[46px] px-5 rounded-[10px] bg-[#2F6BFF] hover:bg-[#2558DB] text-base font-semibold text-white transition cursor-pointer"
              >
                Search
              </button>
              {submittedQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSubmittedQuery("");
                    setCurrentPage(1);
                    syncUrl(activeGenre, 1);
                    void loadMovies(activeGenre, "", 1);
                  }}
                  className="h-[46px] px-3 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm text-slate-300 transition cursor-pointer"
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          <div
            role="tablist"
            aria-label="Movie genres"
            className="flex flex-wrap items-center gap-2.5"
          >
            {MOVIE_GENRES.map((genre) => {
              const active = !submittedQuery && activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectGenre(genre)}
                  className={`h-[46px] px-5 rounded-full text-[15px] leading-none transition cursor-pointer ${
                    active
                      ? "bg-[#2F6BFF] text-white font-semibold"
                      : "bg-[#151A2C]/90 border border-white/[0.08] text-slate-300 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/20"
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </section>

        <MovieGrid
          title="Movies"
          subtitle=""
          movies={movies}
          myList={myList}
          sort={activeSort}
          onSortChange={handleSortChange}
          loading={loading}
          error={error}
          emptyMessage={
            submittedQuery
              ? `No movies matched "${submittedQuery}". Try another title.`
              : `No ${activeGenre === "All" ? "" : `${activeGenre} `}movies could be loaded right now.`
          }
          playingMovieId={null}
          streamLoading={false}
          showBackHome
          catalogLayout
          currentPage={currentPage}
          hasMore={hasMore}
          onPageChange={handlePageChange}
          isInMyList={isInMyList}
          onPlay={handleOpenMovie}
          onToggleMyList={toggleMyList}
          onBackHome={() => router.push("/")}
        />
        </div>
      </main>
    </div>
  );
}
