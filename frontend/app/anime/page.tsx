"use client";

import { useCallback, useEffect, useState } from "react";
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
  const [activeFilter, setActiveFilter] = useState<AnimeFilter>("bypopularity");
  const [searchQuery, setSearchQuery] = useState("");
  const [shows, setShows] = useState<AnimeShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnime = useCallback(
    async (genre: string, filter: AnimeFilter, query: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "25" });
        if (query) {
          params.set("q", query);
        } else {
          params.set("filter", filter);
          if (genre !== "All") params.set("genre", genre);
        }

        const res = await fetch(`/api/anime?${params.toString()}`);
        const data = await res.json();
        if (!res.ok || !Array.isArray(data)) {
          setError(data?.error || "Failed to load anime catalog.");
          setShows([]);
          return;
        }
        setShows(data);
      } catch {
        setError("Network error while loading anime.");
        setShows([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const genreParam = params?.get("genre")?.trim();
    const initialGenre =
      genreParam &&
      ANIME_GENRES.some((g) => g.toLowerCase() === genreParam.toLowerCase())
        ? ANIME_GENRES.find(
            (g) => g.toLowerCase() === genreParam.toLowerCase()
          )!
        : "All";

    setActiveGenre(initialGenre);
    void loadAnime(initialGenre, "bypopularity", "");
  }, [loadAnime]);

  const handleSelectGenre = (genre: string) => {
    setActiveGenre(genre);
    setSearchQuery("");
    const nextUrl =
      genre === "All" ? "/anime" : `/anime?genre=${encodeURIComponent(genre)}`;
    window.history.replaceState(null, "", nextUrl);
    void loadAnime(genre, activeFilter, "");
  };

  const handleSelectFilter = (filter: AnimeFilter) => {
    setActiveFilter(filter);
    setSearchQuery("");
    void loadAnime(activeGenre, filter, "");
  };

  const handleSearchAnime = (query: string) => {
    setSearchQuery(query);
    if (!query) {
      void loadAnime(activeGenre, activeFilter, "");
      return;
    }
    void loadAnime("All", activeFilter, query);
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

      <main className="relative z-20 flex-1 pt-6 sm:pt-8">
        {/* Anime Genre Filter Bar */}
        <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pb-5">
          <div className="mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2F6BFF]/15 border border-[#4F8BFF]/30 text-[11px] font-semibold uppercase tracking-wider text-[#8FB4FF] mb-2">
              Anime Catalog
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Explore Anime by Genre
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Anime genres"
            className="flex flex-wrap items-center gap-2"
          >
            {ANIME_GENRES.map((genre) => {
              const active = !searchQuery && activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectGenre(genre)}
                  className={`h-[42px] px-[18px] rounded-full text-sm leading-none transition cursor-pointer ${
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
          searchQuery={searchQuery}
          activeGenre={activeGenre === "All" ? undefined : activeGenre}
          activeFilter={activeFilter}
          onSelectFilter={handleSelectFilter}
          onSearchAnime={handleSearchAnime}
          onOpenAnime={handleOpenAnime}
          onBackHome={() => router.push("/")}
        />
      </main>
    </div>
  );
}
