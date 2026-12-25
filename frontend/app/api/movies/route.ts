import { NextResponse } from "next/server";
import {
  fetchYtsMovies,
  fetchYtsMoviesPage,
  type YtsMoviesPageResult,
  type YtsQueryParams,
} from "@/lib/yts";
import {
  fetchCinemetaMoviePool,
  fetchCinemetaMoviesByGenre,
  fetchCinemetaMoviesByYear,
  fetchCinemetaTopMovies,
} from "@/lib/cinemeta";
import {
  fetchTmdbMoviesByGenrePage,
  fetchTmdbNowPlayingMoviesPage,
  fetchTmdbRatedMoviesPage,
  fetchTmdbTrendingMovies,
  fetchTmdbTrendingMoviesPage,
  isTmdbConfigured,
} from "@/lib/tmdb";
import { enrichMoviesWithQuality } from "@/lib/movieQualityEnrich";
import type { Movie } from "@/types/movie";

async function safeFetchYtsMovies(params: YtsQueryParams): Promise<Movie[]> {
  try {
    return await fetchYtsMovies(params);
  } catch {
    return [];
  }
}

async function safeFetchYtsMoviesPage(
  params: YtsQueryParams
): Promise<YtsMoviesPageResult> {
  try {
    return await fetchYtsMoviesPage(params);
  } catch {
    return { movies: [], movieCount: 0, totalPages: 1 };
  }
}

function dedupeById(movies: Movie[]): Movie[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}

const CATALOG_CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=600";

async function jsonPaginated(movies: Movie[], hasMore: boolean, totalPages?: number) {
  const enriched = await enrichMoviesWithQuality(movies);
  const headers: Record<string, string> = {
    "X-Has-More": hasMore ? "true" : "false",
    "Cache-Control": CATALOG_CACHE_HEADER,
  };
  if (typeof totalPages === "number" && Number.isFinite(totalPages) && totalPages >= 1) {
    headers["X-Total-Pages"] = String(Math.floor(totalPages));
  }
  return NextResponse.json(enriched, { headers });
}

function slicePage(items: Movie[], page: number, limit: number) {
  const start = (page - 1) * limit;
  const end = start + limit;
  return {
    pageItems: items.slice(start, end),
    hasMore: items.length > end,
    totalPages: Math.max(1, Math.ceil(items.length / limit)),
  };
}

function filterAndSortPool(
  pool: Movie[],
  category: "top_rated" | "decent_rated" | "latest"
): Movie[] {
  if (category === "top_rated") {
    return pool
      .filter((movie) => movie.rating >= 7.5 && movie.rating <= 10)
      .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
  }
  if (category === "decent_rated") {
    return pool
      .filter((movie) => movie.rating > 0 && movie.rating < 7.5)
      .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
  }
  return pool
    .filter((movie) => movie.year > 0)
    .sort((a, b) => b.year - a.year || b.rating - a.rating || a.id - b.id);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim().toLowerCase();
  const genre = searchParams.get("genre")?.trim();
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 20;
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  try {
    // Rating-filtered catalogs (with or without genre): TMDB primary, YTS & Cinemeta fallback
    if (category === "top_rated" || category === "decent_rated") {
      if (isTmdbConfigured()) {
        const tmdbRated = await fetchTmdbRatedMoviesPage(
          category,
          genre || undefined,
          page,
          limit
        );
        if (tmdbRated.movies.length > 0) {
          return jsonPaginated(
            tmdbRated.movies.slice(0, limit),
            tmdbRated.hasMore,
            tmdbRated.totalPages
          );
        }
      }

      const ytsPrimary = await safeFetchYtsMoviesPage({
        genre: genre || undefined,
        sort_by: "rating",
        order_by: "desc",
        minimum_rating: category === "top_rated" ? 7.5 : undefined,
        limit: Math.min(50, limit + 10),
        page,
      });
      const orderedPrimary = filterAndSortPool(
        dedupeById(ytsPrimary.movies),
        category
      );
      if (orderedPrimary.length > 0) {
        return jsonPaginated(
          orderedPrimary.slice(0, limit),
          orderedPrimary.length >= limit || page < ytsPrimary.totalPages,
          ytsPrimary.totalPages
        );
      }

      const pool = await fetchCinemetaMoviePool(genre || undefined);
      const ordered = filterAndSortPool(pool, category);
      const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    if (genre) {
      if (isTmdbConfigured()) {
        const tmdbGenre = await fetchTmdbMoviesByGenrePage(
          genre,
          page,
          category === "latest" ? "primary_release_date.desc" : "popularity.desc",
          limit
        );
        if (tmdbGenre.movies.length > 0) {
          return jsonPaginated(
            tmdbGenre.movies.slice(0, limit),
            tmdbGenre.hasMore,
            tmdbGenre.totalPages
          );
        }
      }

      if (category === "latest") {
        const ytsLatestGenre = await safeFetchYtsMoviesPage({
          genre,
          sort_by: "date_added",
          order_by: "desc",
          limit,
          page,
        });
        if (ytsLatestGenre.movies.length > 0) {
          const deduped = dedupeById(ytsLatestGenre.movies);
          return jsonPaginated(
            deduped.slice(0, limit),
            deduped.length >= limit || page < ytsLatestGenre.totalPages,
            ytsLatestGenre.totalPages
          );
        }
        const pool = await fetchCinemetaMoviePool(genre);
        const ordered = filterAndSortPool(pool, "latest");
        const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
        return jsonPaginated(pageItems, hasMore, totalPages);
      }

      const ytsGenre = await safeFetchYtsMoviesPage({
        genre,
        sort_by: "download_count",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsGenre.movies.length > 0) {
        const deduped = dedupeById(ytsGenre.movies);
        return jsonPaginated(
          deduped.slice(0, limit),
          deduped.length >= limit || page < ytsGenre.totalPages,
          ytsGenre.totalPages
        );
      }

      const skip = (page - 1) * limit;
      const cinemetaGenre = await fetchCinemetaMoviesByGenre(
        genre,
        Math.min(50, limit + 10),
        skip
      );
      const unique = dedupeById(cinemetaGenre);
      return jsonPaginated(unique.slice(0, limit), unique.length > limit);
    }

    if (category === "popular") {
      const targetLimit = Math.max(limit, 24);
      if (isTmdbConfigured()) {
        const tmdbPopular = await fetchTmdbTrendingMoviesPage("week", page, targetLimit);
        if (tmdbPopular.movies.length > 0) {
          return jsonPaginated(
            tmdbPopular.movies.slice(0, targetLimit),
            tmdbPopular.hasMore,
            tmdbPopular.totalPages
          );
        }
      }
      const ytsPopular = await safeFetchYtsMoviesPage({
        sort_by: "seeds",
        order_by: "desc",
        limit: targetLimit,
        page,
      });
      if (ytsPopular.movies.length > 0) {
        const deduped = dedupeById(ytsPopular.movies);
        return jsonPaginated(
          deduped.slice(0, targetLimit),
          deduped.length >= targetLimit || page < ytsPopular.totalPages,
          ytsPopular.totalPages
        );
      }

      const skip = (page - 1) * targetLimit;
      const cinemetaPopular = await fetchCinemetaTopMovies(
        Math.min(50, targetLimit + 10),
        skip
      );
      const unique = dedupeById(cinemetaPopular);
      return jsonPaginated(
        unique.slice(0, targetLimit),
        unique.length > targetLimit
      );
    }

    if (category === "latest") {
      if (isTmdbConfigured()) {
        const tmdbLatest = await fetchTmdbNowPlayingMoviesPage(page, limit);
        if (tmdbLatest.movies.length > 0) {
          return jsonPaginated(
            tmdbLatest.movies.slice(0, limit),
            tmdbLatest.hasMore,
            tmdbLatest.totalPages
          );
        }
      }
      const ytsLatest = await safeFetchYtsMoviesPage({
        sort_by: "date_added",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsLatest.movies.length > 0) {
        const deduped = dedupeById(ytsLatest.movies);
        return jsonPaginated(
          deduped.slice(0, limit),
          deduped.length >= limit || page < ytsLatest.totalPages,
          ytsLatest.totalPages
        );
      }

      const currentYear = new Date().getFullYear();
      const years = Array.from({ length: 6 }, (_, index) => currentYear - index);
      const yearlyCatalogs = await Promise.all(
        years.map((year) => fetchCinemetaMoviesByYear(year, limit * page + limit))
      );
      const latest = filterAndSortPool(dedupeById(yearlyCatalogs.flat()), "latest");
      const { pageItems, hasMore, totalPages } = slicePage(latest, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    if (category === "all") {
      if (isTmdbConfigured()) {
        const tmdbAll = await fetchTmdbTrendingMoviesPage("week", page, limit);
        if (tmdbAll.movies.length > 0) {
          return jsonPaginated(
            tmdbAll.movies.slice(0, limit),
            tmdbAll.hasMore,
            tmdbAll.totalPages
          );
        }
      }
      const ytsAll = await safeFetchYtsMoviesPage({
        sort_by: "date_added",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsAll.movies.length > 0) {
        const deduped = dedupeById(ytsAll.movies);
        return jsonPaginated(
          deduped.slice(0, limit),
          deduped.length >= limit || page < ytsAll.totalPages,
          ytsAll.totalPages
        );
      }

      const currentYear = new Date().getFullYear();
      const [popular, recentYears] = await Promise.all([
        fetchCinemetaTopMovies(limit * page + limit),
        Promise.all(
          Array.from({ length: 5 }, (_, index) =>
            fetchCinemetaMoviesByYear(currentYear - index, limit * page + limit)
          )
        ),
      ]);
      const recent = dedupeById(recentYears.flat()).sort(
        (a, b) => b.year - a.year || b.rating - a.rating
      );
      const popularUnique = dedupeById(popular);
      const mixed: Movie[] = [];
      const seen = new Set<number>();
      for (let index = 0; index < Math.max(recent.length, popularUnique.length); index++) {
        for (const movie of [popularUnique[index], recent[index]]) {
          if (movie && !seen.has(movie.id)) {
            seen.add(movie.id);
            mixed.push(movie);
          }
        }
      }
      const { pageItems, hasMore, totalPages } = slicePage(mixed, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    // Default / category=home:
    // When TMDB is configured, power Top 10, Trending, and New Releases directly from TMDB.
    if (isTmdbConfigured()) {
      const [weeklyRes, dailyRes, nowPlayingRes] = await Promise.all([
        fetchTmdbTrendingMoviesPage("week", 1, 20),
        fetchTmdbTrendingMoviesPage("day", 1, 20),
        fetchTmdbNowPlayingMoviesPage(1, 30),
      ]);

      const weekly = dedupeById(weeklyRes.movies);
      const daily = dedupeById(dailyRes.movies);
      const nowPlaying = dedupeById(nowPlayingRes.movies);

      if (weekly.length > 0 || nowPlaying.length > 0) {
        const usedIds = new Set<number>();
        const takeUnused = (pool: Movie[], count: number): Movie[] => {
          const out: Movie[] = [];
          for (const m of pool) {
            if (usedIds.has(m.id)) continue;
            usedIds.add(m.id);
            out.push(m);
            if (out.length >= count) break;
          }
          return out;
        };

        const topTen = takeUnused([...daily, ...weekly, ...nowPlaying], 10);
        const trending = takeUnused([...weekly, ...daily, ...nowPlaying], 6);
        const newReleases = takeUnused([...nowPlaying, ...daily, ...weekly], 18);

        const [enrichedTopTen, enrichedTrending, enrichedNewReleases] =
          await Promise.all([
            enrichMoviesWithQuality(topTen),
            enrichMoviesWithQuality(trending),
            enrichMoviesWithQuality(newReleases),
          ]);

        return NextResponse.json(
          {
            topTen: enrichedTopTen,
            trending: enrichedTrending,
            newReleases: enrichedNewReleases,
          },
          { headers: { "Cache-Control": CATALOG_CACHE_HEADER } }
        );
      }
    }

    // Fallback when TMDB is not configured or unavailable:
    // 1) Cinemeta global trending
    // 2) YTS live top-seeded torrents right now (hottest downloads this week)
    // 3) YTS newest uploads (this month's new releases, ranked by year + live seeds)
    const currentYear = new Date().getFullYear();
    const [primaryTrending, ytsHotNow, ytsRecent] = await Promise.all([
      (async () => {
        if (isTmdbConfigured()) {
          const tmdb = await fetchTmdbTrendingMovies("week");
          if (tmdb.length > 0) return tmdb;
        }
        return fetchCinemetaTopMovies(40).catch(() => [] as Movie[]);
      })(),
      safeFetchYtsMovies({
        sort_by: "seeds",
        order_by: "desc",
        limit: 40,
      }),
      safeFetchYtsMovies({
        sort_by: "date_added",
        order_by: "desc",
        limit: 50,
      }),
    ]);

    const getMaxSeeds = (m: Movie) =>
      (m.torrents ?? []).reduce((max, t) => Math.max(max, t.seeds ?? 0), 0);
    const normalizeTitleYear = (m: Movie) => {
      const clean = (m.title_english || m.title || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      return clean ? `${clean}:${m.year || 0}` : "";
    };

    // Index YTS movies by IMDb code and normalized (title+year) so TMDB/Cinemeta
    // trending titles automatically get YTS torrents pre-attached when available
    const ytsByImdb = new Map<string, Movie>();
    const ytsByTitleYear = new Map<string, Movie>();
    for (const m of [...ytsHotNow, ...ytsRecent]) {
      const code = (m.imdb_code || "").trim().toLowerCase();
      if (code && !ytsByImdb.has(code)) {
        ytsByImdb.set(code, m);
      }
      const ty = normalizeTitleYear(m);
      if (ty && !ytsByTitleYear.has(ty)) {
        ytsByTitleYear.set(ty, m);
      }
    }

    const enrichedCinemetaTop = dedupeById(
      primaryTrending.map((m) => {
        const code = (m.imdb_code || "").trim().toLowerCase();
        const ty = normalizeTitleYear(m);
        const ytsMatch =
          (code && ytsByImdb.get(code)) ||
          (ty && ytsByTitleYear.get(ty));
        if (!ytsMatch) return m;
        return {
          ...ytsMatch,
          background_image: m.background_image || ytsMatch.background_image,
          background_image_original:
            m.background_image_original ||
            m.background_image ||
            ytsMatch.background_image_original,
        };
      })
    );

    const ytsHotUnique = dedupeById(ytsHotNow);
    const recentYtsHot = ytsHotUnique.filter((m) => (m.year || 0) >= currentYear - 1);
    const olderYtsHot = ytsHotUnique.filter((m) => (m.year || 0) < currentYear - 1);

    if (
      enrichedCinemetaTop.length > 0 ||
      ytsHotUnique.length > 0 ||
      ytsRecent.length > 0
    ) {
      const usedIds = new Set<number>();
      const usedImdb = new Set<string>();
      const markUsed = (m: Movie) => {
        usedIds.add(m.id);
        const code = (m.imdb_code || "").trim().toLowerCase();
        if (code) usedImdb.add(code);
      };
      const isUnused = (m: Movie) => {
        if (usedIds.has(m.id)) return false;
        const code = (m.imdb_code || "").trim().toLowerCase();
        return !code || !usedImdb.has(code);
      };

      // Top 10 today: this week's biggest global trending hits (Cinemeta top, YTS-enriched)
      const topPool = dedupeById([
        ...enrichedCinemetaTop,
        ...recentYtsHot,
        ...olderYtsHot,
      ]);
      const topTen: Movie[] = [];
      for (const m of topPool) {
        if (!isUnused(m)) continue;
        topTen.push(m);
        markUsed(m);
        if (topTen.length >= 10) break;
      }

      // Trending this week: hottest live-seeded recent YTS movies, then remaining global trending
      const trendingPool = dedupeById([
        ...recentYtsHot,
        ...enrichedCinemetaTop,
        ...olderYtsHot,
      ]);
      const trending: Movie[] = [];
      for (const m of trendingPool) {
        if (!isUnused(m)) continue;
        trending.push(m);
        markUsed(m);
        if (trending.length >= 6) break;
      }

      // New releases: newest YTS uploads from this month, newest year & highest live seeds first
      const recentSorted = dedupeById(ytsRecent).sort(
        (a, b) =>
          (b.year || 0) - (a.year || 0) ||
          getMaxSeeds(b) - getMaxSeeds(a) ||
          (b.rating || 0) - (a.rating || 0)
      );
      const newReleases: Movie[] = [];
      for (const m of [...recentSorted, ...enrichedCinemetaTop]) {
        if (!isUnused(m)) continue;
        newReleases.push(m);
        markUsed(m);
        if (newReleases.length >= 18) break;
      }

      return NextResponse.json(
        { topTen, trending, newReleases },
        { headers: { "Cache-Control": CATALOG_CACHE_HEADER } }
      );
    }

    // Fallback to Cinemeta year catalog only if everything above returned empty
    const [topRaw, yearRaw] = await Promise.all([
      fetchCinemetaTopMovies(50),
      fetchCinemetaMoviesByYear(currentYear, 50),
    ]);

    const topUnique = dedupeById(topRaw);
    const topTen = topUnique.slice(0, 10);
    const usedIds = new Set(topTen.map((m) => m.id));

    const remainingTop = topUnique.filter((m) => !usedIds.has(m.id));
    const ratedRemaining = remainingTop.filter((m) => m.rating > 0);
    const unratedRemaining = remainingTop.filter((m) => m.rating <= 0);
    const trending = [...ratedRemaining, ...unratedRemaining].slice(0, 6);
    trending.forEach((m) => usedIds.add(m.id));

    const currentYearPool = dedupeById([
      ...yearRaw.filter((m) => m.year === currentYear),
      ...topUnique.filter((m) => m.year === currentYear),
    ]).filter((m) => !usedIds.has(m.id));

    let newReleases = currentYearPool.slice(0, 18);

    if (newReleases.length < 18) {
      const prevYearRaw = await fetchCinemetaMoviesByYear(currentYear - 1, 30);
      const alreadyNew = new Set(newReleases.map((m) => m.id));
      const prevYearFiltered = dedupeById(prevYearRaw).filter(
        (m) =>
          m.year === currentYear - 1 &&
          !usedIds.has(m.id) &&
          !alreadyNew.has(m.id)
      );
      newReleases = [...newReleases, ...prevYearFiltered].slice(0, 18);
    }

    return NextResponse.json(
      { topTen, trending, newReleases },
      { headers: { "Cache-Control": CATALOG_CACHE_HEADER } }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
