import { NextResponse } from "next/server";
import {
  isTmdbConfigured,
  searchTmdbMovieSuggestions,
  searchTmdbSeriesSuggestions,
} from "@/lib/tmdb";
import { searchAnimeSuggestions } from "@/lib/anime";
import { fetchYtsMovies } from "@/lib/yts";
import { searchFallbackMovieMetadata } from "@/lib/cinemeta";
import { searchSeries } from "@/lib/series";
import {
  rankSearchSuggestions,
  type RawSuggestionCandidate,
} from "@/lib/searchSuggestions";
import { SEARCH_SUGGESTIONS_CONFIG } from "@/lib/searchSuggestionsConfig";

type SuggestionScope = "all" | "movie" | "series" | "anime";

function parseScope(raw: string | null): SuggestionScope {
  const value = (raw || "").trim().toLowerCase();
  if (value === "movie" || value === "movies") return "movie";
  if (value === "series" || value === "tv") return "series";
  if (value === "anime") return "anime";
  return "all";
}

async function fetchMovieCandidates(query: string): Promise<RawSuggestionCandidate[]> {
  if (isTmdbConfigured()) {
    try {
      return await searchTmdbMovieSuggestions(query, 20);
    } catch {
      // Fall back to YTS + Cinemeta if TMDB fails or times out
    }
  }

  // Fallback when TMDB is not configured or unavailable: YTS + Cinemeta
  const [ytsResult, cinemetaResult] = await Promise.allSettled([
    fetchYtsMovies({
      query_term: query,
      sort_by: "seeds",
      order_by: "desc",
      limit: 16,
      page: 1,
    }),
    searchFallbackMovieMetadata(query, 10),
  ]);

  const yts = ytsResult.status === "fulfilled" ? ytsResult.value : [];
  const cinemeta =
    cinemetaResult.status === "fulfilled" ? cinemetaResult.value : [];

  if (ytsResult.status === "rejected" && cinemetaResult.status === "rejected") {
    throw new Error("Movie search unavailable");
  }

  return [...yts, ...cinemeta].map((m) => ({
    id: m.id,
    kind: "movie" as const,
    title: (m.title_english || m.title || "").trim(),
    altTitles:
      m.title && m.title_english && m.title !== m.title_english
        ? [m.title]
        : undefined,
    year: m.year || 0,
    rating: m.rating || 0,
    poster: m.medium_cover_image || m.large_cover_image || "",
    backdrop: m.background_image || m.large_cover_image || "",
    genre: m.genres?.[0],
    // Map YTS download/like counts into a TMDB-like popularity proxy when TMDB is off
    popularity: Math.max(
      10,
      Math.min(100, (m.like_count ?? 0) / 10 + (m.download_count ?? 0) / 5000)
    ),
    voteCount: Math.max(50, m.like_count ?? 0),
  }));
}

async function fetchSeriesCandidates(
  query: string
): Promise<RawSuggestionCandidate[]> {
  if (isTmdbConfigured()) {
    try {
      return await searchTmdbSeriesSuggestions(query, 20);
    } catch {
      // Fall back to TVMaze if TMDB fails or times out
    }
  }

  const shows = await searchSeries(query);
  return shows.slice(0, 20).map((s) => ({
    id: s.id,
    kind: "series" as const,
    title: s.name,
    year: s.year || 0,
    releaseDate: s.premiered,
    rating: s.rating || 0,
    poster: s.poster || "",
    backdrop: s.backdrop || s.poster || "",
    genre: s.genres?.[0],
    status: s.status,
    popularity: s.rating > 0 ? s.rating * 6 : 8,
    voteCount: s.rating > 0 ? 100 : 10,
  }));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim();
  const scope = parseScope(searchParams.get("scope"));
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam >= 1
      ? Math.min(Math.floor(limitParam), SEARCH_SUGGESTIONS_CONFIG.maxSuggestions)
      : SEARCH_SUGGESTIONS_CONFIG.maxSuggestions;

  if (query.length < SEARCH_SUGGESTIONS_CONFIG.minQueryLength) {
    return NextResponse.json(
      { query, suggestions: [] },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  }

  const tasks: Promise<RawSuggestionCandidate[]>[] = [];
  if (scope === "all" || scope === "movie") {
    tasks.push(fetchMovieCandidates(query));
  }
  if (scope === "all" || scope === "series") {
    tasks.push(fetchSeriesCandidates(query));
  }
  if (scope === "all" || scope === "anime") {
    tasks.push(searchAnimeSuggestions(query, 20));
  }

  const settled = await Promise.allSettled(tasks);
  const candidates: RawSuggestionCandidate[] = [];
  let succeededCount = 0;

  for (const result of settled) {
    if (result.status === "fulfilled") {
      succeededCount += 1;
      candidates.push(...result.value);
    }
  }

  if (succeededCount === 0) {
    return NextResponse.json(
      { error: "Search suggestions are temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }

  const suggestions = rankSearchSuggestions(query, candidates, { limit });

  return NextResponse.json(
    { query, suggestions },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    }
  );
}
