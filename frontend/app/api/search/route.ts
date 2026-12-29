import { NextResponse } from "next/server";
import { fetchYtsMovies } from "@/lib/yts";
import { searchFallbackMovieMetadata } from "@/lib/cinemeta";
import { fetchPirateBayMovieTorrents } from "@/lib/piratebay";
import { isTmdbConfigured, searchTmdbMovies } from "@/lib/tmdb";
import { enrichMoviesWithQuality } from "@/lib/movieQualityEnrich";
import type { Movie } from "@/types/movie";

const FALLBACK_ENRICH_LIMIT = 6;
const FALLBACK_TIMEOUT_MS = 4500;

function normalizeTitleKey(title: string, year?: number): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return year && year > 1900 ? `${clean}:${year}` : clean;
}

async function resolveFallbackMovies(
  query: string,
  existingMovies: Movie[]
): Promise<Movie[]> {
  const candidates = await searchFallbackMovieMetadata(query, 10).catch(
    () => []
  );
  if (candidates.length === 0) return [];

  const existingImdb = new Set(
    existingMovies
      .map((m) => (m.imdb_code || "").toLowerCase())
      .filter(Boolean)
  );
  const existingTitles = new Set(
    existingMovies.map((m) =>
      normalizeTitleKey(m.title_english || m.title || "", m.year)
    )
  );

  const uniqueCandidates = candidates
    .filter((m) => {
      const imdb = (m.imdb_code || "").toLowerCase();
      if (imdb && existingImdb.has(imdb)) return false;
      const titleKey = normalizeTitleKey(
        m.title_english || m.title || "",
        m.year
      );
      if (titleKey && existingTitles.has(titleKey)) return false;
      return true;
    })
    .slice(0, FALLBACK_ENRICH_LIMIT);

  if (uniqueCandidates.length === 0) return [];

  // Resolve Pirate Bay torrents for fallback movies in parallel with a tight cap
  const enriched = await Promise.all(
    uniqueCandidates.map(async (movie) => {
      const torrents = await Promise.race([
        fetchPirateBayMovieTorrents({
          imdbCode: movie.imdb_code,
          title: movie.title_english || movie.title,
          year: movie.year,
          limit: 3,
        }).catch(() => []),
        new Promise<typeof movie.torrents>((resolve) =>
          setTimeout(() => resolve([]), FALLBACK_TIMEOUT_MS)
        ),
      ]);

      return {
        ...movie,
        torrents: torrents ?? [],
      };
    })
  );

  const playable = enriched.filter((m) => (m.torrents?.length ?? 0) > 0);
  if (playable.length > 0) {
    return playable;
  }

  // If YTS returned nothing and TPB timed out / had 0 results, still return top metadata matches
  // so users can open the watch page (which also retries TPB + Nyaa + YTS by IMDb ID)
  return existingMovies.length === 0 ? enriched.slice(0, 4) : [];
}

async function resolveSuggestionMovies(
  query: string,
  existingMovies: Movie[]
): Promise<Movie[]> {
  const candidates = await searchFallbackMovieMetadata(query, 10).catch(
    () => []
  );
  const existingImdb = new Set(
    existingMovies.map((movie) => (movie.imdb_code || "").toLowerCase())
  );
  const existingTitles = new Set(
    existingMovies.map((movie) =>
      normalizeTitleKey(movie.title_english || movie.title || "", movie.year)
    )
  );

  return candidates
    .filter((movie) => {
      const imdb = (movie.imdb_code || "").toLowerCase();
      if (imdb && existingImdb.has(imdb)) return false;
      const titleKey = normalizeTitleKey(
        movie.title_english || movie.title || "",
        movie.year
      );
      return !titleKey || !existingTitles.has(titleKey);
    })
    .slice(0, Math.max(0, 6 - existingMovies.length));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const isSuggestion = searchParams.get("suggest") === "1";
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  // Primary: TMDB search when configured
  let tmdbSucceeded = false;
  if (isTmdbConfigured()) {
    try {
      const tmdbSearch = await searchTmdbMovies(
        query,
        page,
        isSuggestion ? 6 : 24
      );
      tmdbSucceeded = true;
      if (tmdbSearch.movies.length > 0) {
        const slice = isSuggestion
          ? tmdbSearch.movies.slice(0, 6)
          : tmdbSearch.movies;
        const enriched = await enrichMoviesWithQuality(slice, {
          searchQuery: query,
        });
        return NextResponse.json(enriched, {
          headers: {
            "X-Has-More": tmdbSearch.hasMore ? "true" : "false",
            "X-Total-Pages": String(tmdbSearch.totalPages),
            "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
          },
        });
      }
    } catch {
      // Fall through to YTS + Cinemeta fallback
    }
  }

  let ytsMovies: Movie[] = [];
  let ytsError: string | null = null;

  try {
    ytsMovies = await fetchYtsMovies({
      query_term: query,
      sort_by: "seeds",
      order_by: "desc",
      limit: 24,
      page,
    });
  } catch (error) {
    ytsError = error instanceof Error ? error.message : "Failed to fetch";
  }

  // Option 1 fallback: when YTS has no results, very few matches, or is unreachable,
  // supplement with Cinemeta movie metadata + Pirate Bay torrents
  let fallbackMovies: Movie[] = [];
  if (isSuggestion) {
    if (ytsMovies.length < 6) {
      fallbackMovies = await resolveSuggestionMovies(query, ytsMovies);
    }
  } else if (page === 1 && ytsMovies.length < 4) {
    fallbackMovies = await resolveFallbackMovies(query, ytsMovies);
  }

  const combined = [...ytsMovies, ...fallbackMovies];

  if (combined.length === 0) {
    if (ytsError && !tmdbSucceeded) {
      return NextResponse.json({ error: ytsError }, { status: 500 });
    }
    return NextResponse.json([], {
      headers: {
        "X-Has-More": "false",
        "X-Total-Pages": "1",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  }

  return NextResponse.json(isSuggestion ? combined.slice(0, 6) : combined, {
    headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300" },
  });
}
