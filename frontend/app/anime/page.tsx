"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import AnimeGrid, { type AnimeFilter } from "@/components/AnimeGrid";
import { useMyList } from "@/lib/myList";
import type { AnimeShow } from "@/types/anime";

const ANIME_GENRES = [
  "All",
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
] as const;

export default function AnimePage() {
  const router = useRouter();
  const { myList } = useMyList();

  const [activeGenre, setActiveGenre] = useState<string>("All");
  const [activeFilter, setActiveFilter] = useState<AnimeFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [shows, setShows] = useState<AnimeShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnime = useCallback(
    async (genre: string, filter: AnimeFilter, query: string, page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          limit: "36",
          page: String(page),
        });
        if (query) {
          params.set("q", query);
        } else {
          params.set(
            "filter",
            filter === "favorites"
              ? "favorite"
              : filter === "newest"
                ? "newest"
                : "bypopularity"
          );
          if (genre !== "All") params.set("genre", genre);
        }

        const res = await fetch(`/api/anime?${params.toString()}`);
        const data = await res.json();
        if (!res.ok || !Array.isArray(data)) {
          setError(data?.error || "Failed to load anime catalog.");
          setShows([]);
          setHasMore(false);
          return;
        }
        setShows(data);
        setHasMore(data.length >= (query ? 18 : 24));
      } catch {
        setError("Network error while loading anime.");
        setShows([]);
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
    window.history.replaceState(null, "", qs ? `/anime?${qs}` : "/anime");
  };

  useEffect(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const genreParam = params?.get("genre")?.trim();
    const pageParam = Number(params?.get("page"));
    const initialPage =
      Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
    const initialGenre =
      genreParam &&
      ANIME_GENRES.some((g) => g.toLowerCase() === genreParam.toLowerCase())
        ? ANIME_GENRES.find(
            (g) => g.toLowerCase() === genreParam.toLowerCase()
          )!
        : "All";

    setActiveGenre(initialGenre);
    setCurrentPage(initialPage);
    void loadAnime(initialGenre, "all", "", initialPage);
  }, [loadAnime]);

  const handleSelectGenre = (genre: string) => {
    setActiveGenre(genre);
    setSubmittedQuery("");
    setSearchInput("");
    setCurrentPage(1);
    syncUrl(genre, 1);
    void loadAnime(genre, activeFilter, "", 1);
  };

  const handleSelectFilter = (filter: AnimeFilter) => {
    setActiveFilter(filter);
    setSubmittedQuery("");
    setSearchInput("");
    setCurrentPage(1);
    syncUrl(activeGenre, 1);
    void loadAnime(activeGenre, filter, "", 1);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setSubmittedQuery(trimmed);
    setCurrentPage(1);
    if (!trimmed) {
      syncUrl(activeGenre, 1);
      void loadAnime(activeGenre, activeFilter, "", 1);
      return;
    }
    syncUrl("All", 1);
    void loadAnime("All", activeFilter, trimmed, 1);
  };

  const handleSearchAnime = (query: string) => {
    setSearchInput(query);
    setSubmittedQuery(query);
    setCurrentPage(1);
    if (!query) {
      syncUrl(activeGenre, 1);
      void loadAnime(activeGenre, activeFilter, "", 1);
      return;
    }
    syncUrl("All", 1);
    void loadAnime("All", activeFilter, query, 1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (!submittedQuery) {
      syncUrl(activeGenre, page);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    void loadAnime(
      submittedQuery ? "All" : activeGenre,
      activeFilter,
      submittedQuery,
      page
    );
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies") router.push("/movies");
    else if (tab === "series") router.push("/series");
    else if (tab === "anime") router.push("/anime");
    else if (tab === "mylist") router.push("/?tab=mylist");
  };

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

  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col">
      <Navbar
        activeTab="anime"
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
                {submittedQuery ? "Search Anime" : "Anime"}
              </h1>
              <p className="mt-2 text-[13px] text-slate-400 sm:text-sm">
                {submittedQuery
                  ? `Results matching "${submittedQuery}"`
                  : "Top anime ready to stream"}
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
                placeholder="Search anime..."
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
                    void loadAnime(activeGenre, activeFilter, "", 1);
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
            aria-label="Anime genres"
            className="flex flex-wrap items-center gap-2.5"
          >
            {ANIME_GENRES.map((genre) => {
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

        <AnimeGrid
          shows={shows}
          loading={loading}
          error={error}
          searchQuery={submittedQuery}
          activeGenre={activeGenre === "All" ? undefined : activeGenre}
          activeFilter={activeFilter}
          catalogLayout
          currentPage={currentPage}
          hasMore={hasMore}
          onPageChange={handlePageChange}
          onSelectFilter={handleSelectFilter}
          onSearchAnime={handleSearchAnime}
          onOpenAnime={handleOpenAnime}
          onBackHome={() => router.push("/")}
        />
        </div>
      </main>
    </div>
  );
}
