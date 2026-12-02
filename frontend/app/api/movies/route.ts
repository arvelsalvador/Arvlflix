import { NextResponse } from "next/server";
import { fetchYtsMovies } from "@/lib/yts";
import {
  fetchCinemetaMoviePool,
  fetchCinemetaMoviesByGenre,
  fetchCinemetaMoviesByYear,
  fetchCinemetaTopMovies,
} from "@/lib/cinemeta";
import type { Movie } from "@/types/movie";

function dedupeById(movies: Movie[]): Movie[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}

function jsonPaginated(movies: Movie[], hasMore: boolean, totalPages?: number) {
  const headers: Record<string, string> = {
    "X-Has-More": hasMore ? "true" : "false",
  };
  if (typeof totalPages === "number" && Number.isFinite(totalPages) && totalPages >= 1) {
    headers["X-Total-Pages"] = String(Math.floor(totalPages));
  }
  return NextResponse.json(movies, { headers });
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
    // Rating-filtered catalogs (with or without genre): build a deep deduplicated pool,
    // filter & sort globally, then slice exact `limit`-sized pages with accurate X-Has-More.
    if (category === "top_rated" || category === "decent_rated") {
      const pool = await fetchCinemetaMoviePool(genre || undefined);
      if (pool.length > 0) {
        const ordered = filterAndSortPool(pool, category);
        const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
        return jsonPaginated(pageItems, hasMore, totalPages);
      }

      const ytsFallback = await fetchYtsMovies({
        genre: genre || undefined,
        sort_by: "rating",
        order_by: "desc",
        minimum_rating: category === "top_rated" ? 7.5 : undefined,
        limit: Math.min(50, limit + 10),
        page,
      });
      const orderedFallback = filterAndSortPool(dedupeById(ytsFallback), category);
      return jsonPaginated(
        orderedFallback.slice(0, limit),
        orderedFallback.length >= limit
      );
    }

    if (genre) {
      if (category === "latest") {
        const pool = await fetchCinemetaMoviePool(genre);
        if (pool.length > 0) {
          const ordered = filterAndSortPool(pool, "latest");
          const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
          return jsonPaginated(pageItems, hasMore, totalPages);
        }
        const ytsFallback = await fetchYtsMovies({
          genre,
          sort_by: "year",
          order_by: "desc",
          limit,
          page,
        });
        const deduped = dedupeById(ytsFallback);
        return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
      }

      const skip = (page - 1) * limit;
      const cinemetaGenre = await fetchCinemetaMoviesByGenre(
        genre,
        Math.min(50, limit + 10),
        skip
      );
      if (cinemetaGenre.length > 0) {
        const unique = dedupeById(cinemetaGenre);
        return jsonPaginated(unique.slice(0, limit), unique.length > limit);
      }
      const ytsFallback = await fetchYtsMovies({
        genre,
        sort_by: "download_count",
        order_by: "desc",
        limit,
        page,
      });
      const deduped = dedupeById(ytsFallback);
      return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
    }

    if (category === "popular") {
      const targetLimit = Math.max(limit, 24);
      const skip = (page - 1) * targetLimit;
      const cinemetaPopular = await fetchCinemetaTopMovies(
        Math.min(50, targetLimit + 10),
        skip
      );
      if (cinemetaPopular.length > 0) {
        const unique = dedupeById(cinemetaPopular);
        return jsonPaginated(
          unique.slice(0, targetLimit),
          unique.length > targetLimit
        );
      }
      const ytsFallback = await fetchYtsMovies({
        sort_by: "like_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: targetLimit,
        page,
      });
      const deduped = dedupeById(ytsFallback);
      return jsonPaginated(
        deduped.slice(0, targetLimit),
        deduped.length >= targetLimit
      );
    }

    if (category === "latest") {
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
    // Pull real-time IMDb-backed catalogs from Cinemeta so Top 10, Trending, and New Releases
    // are accurate and playable via embed servers (VidSrc V2, VidFast, VidBolt, etc.) using IMDb IDs.
    const currentYear = new Date().getFullYear();
    const [topRaw, yearRaw] = await Promise.all([
      fetchCinemetaTopMovies(50),
      fetchCinemetaMoviesByYear(currentYear, 50),
    ]);

    if (topRaw.length > 0 || yearRaw.length > 0) {
      const topUnique = dedupeById(topRaw);

      // Top 10 today: top 10 most popular movies right now
      const topTen = topUnique.slice(0, 10);
      const usedIds = new Set(topTen.map((m) => m.id));

      // Trending this week: next 6 distinct popular titles (1 featured + 5 trending picks)
      const remainingTop = topUnique.filter((m) => !usedIds.has(m.id));
      const ratedRemaining = remainingTop.filter((m) => m.rating > 0);
      const unratedRemaining = remainingTop.filter((m) => m.rating <= 0);
      const trending = [...ratedRemaining, ...unratedRemaining].slice(0, 6);
      trending.forEach((m) => usedIds.add(m.id));

      // New releases: strictly current-year releases (e.g. 2026), distinct from Top 10 & Trending
      const currentYearPool = dedupeById([
        ...yearRaw.filter((m) => m.year === currentYear),
        ...topUnique.filter((m) => m.year === currentYear),
      ]).filter((m) => !usedIds.has(m.id));

      let newReleases = currentYearPool.slice(0, 18);

      // Edge case (e.g. very early January): pad with previous year only if current year has < 18 titles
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

      return NextResponse.json({ topTen, trending, newReleases });
    }

    // Fallback to YTS only if Cinemeta is completely unreachable
    const [topTenRaw, trendingRaw, newReleasesRaw] = await Promise.all([
      fetchYtsMovies({
        sort_by: "seeds",
        order_by: "desc",
        limit: 12,
      }),
      fetchYtsMovies({
        sort_by: "download_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: 18,
      }),
      fetchYtsMovies({
        sort_by: "year",
        order_by: "desc",
        limit: 36,
      }),
    ]);

    const topTen = dedupeById(topTenRaw).slice(0, 10);
    const usedIds = new Set(topTen.map((m) => m.id));

    const trendingDistinct = dedupeById(trendingRaw).filter(
      (m) => !usedIds.has(m.id)
    );
    const trending = (
      trendingDistinct.length >= 6 ? trendingDistinct : dedupeById(trendingRaw)
    ).slice(0, 6);
    trending.forEach((m) => usedIds.add(m.id));

    const newReleases = dedupeById(newReleasesRaw)
      .filter((m) => !usedIds.has(m.id))
      .slice(0, 18);

    return NextResponse.json({ topTen, trending, newReleases });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
