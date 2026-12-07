import { NextResponse } from "next/server";
import {
  fetchPopularSeriesPage,
  searchSeries,
  type SeriesSortMode,
} from "@/lib/series";
import {
  fetchTmdbRatedSeriesPage,
  fetchTmdbSeriesDiscoverPage,
  fetchTmdbTrendingSeriesPage,
  isTmdbConfigured,
  searchTmdbSeries,
} from "@/lib/tmdb";

const SERIES_CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const genre = searchParams.get("genre")?.trim();
  const sortParam = searchParams.get("sort");
  const sort: SeriesSortMode =
    sortParam === "popular" ||
    sortParam === "newest" ||
    sortParam === "favorites" ||
    sortParam === "top_rated" ||
    sortParam === "decent_rated"
      ? sortParam
      : "all";
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 24;
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  try {
    if (query) {
      if (isTmdbConfigured()) {
        const tmdbSearch = await searchTmdbSeries(query, page, limit);
        if (tmdbSearch.items.length > 0) {
          return NextResponse.json(tmdbSearch.items.slice(0, limit), {
            headers: {
              "X-Has-More": tmdbSearch.hasMore ? "true" : "false",
              "X-Total-Pages": String(tmdbSearch.totalPages),
              "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
            },
          });
        }
      }

      const shows = await searchSeries(query);
      const offset = (page - 1) * limit;
      const pageItems = shows.slice(offset, offset + limit);
      const totalPages = Math.max(1, Math.ceil(shows.length / limit));
      const hasMore = shows.length > offset + limit;
      return NextResponse.json(pageItems, {
        headers: {
          "X-Has-More": hasMore ? "true" : "false",
          "X-Total-Pages": String(totalPages),
          "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
        },
      });
    }

    if (isTmdbConfigured()) {
      const tmdbResult =
        sort === "top_rated" || sort === "decent_rated"
          ? await fetchTmdbRatedSeriesPage(sort, genre || undefined, page, limit)
          : sort === "all" || sort === "popular" || sort === "newest"
            ? genre || sort === "newest"
              ? await fetchTmdbSeriesDiscoverPage({
                  genre: genre || undefined,
                  page,
                  limit,
                  sortBy:
                    sort === "newest" ? "first_air_date.desc" : "popularity.desc",
                })
              : await fetchTmdbTrendingSeriesPage("week", page, limit)
            : null;

      if (tmdbResult && tmdbResult.items.length > 0) {
        return NextResponse.json(tmdbResult.items.slice(0, limit), {
          headers: {
            "X-Has-More": tmdbResult.hasMore ? "true" : "false",
            "X-Total-Pages": String(tmdbResult.totalPages),
            "Cache-Control": SERIES_CACHE_HEADER,
          },
        });
      }
    }

    const { items, hasMore, totalPages } = await fetchPopularSeriesPage(
      limit,
      genre || undefined,
      page,
      sort
    );
    return NextResponse.json(items, {
      headers: {
        "X-Has-More": hasMore ? "true" : "false",
        "X-Total-Pages": String(totalPages),
        "Cache-Control": SERIES_CACHE_HEADER,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load TV series.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
