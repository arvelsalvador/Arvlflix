import { NextResponse } from "next/server";

const DEFAULT_API_URLS = [
  "https://yts.lt/api/v2/list_movies.json",
  "https://yts.bz/api/v2/list_movies.json",
  "https://yts.am/api/v2/list_movies.json",
  "https://yts.ag/api/v2/list_movies.json",
  "https://yts.mx/api/v2/list_movies.json",
];

const REQUEST_TIMEOUT_MS = 8000;

interface YtsApiResponse {
  status?: string;
  status_message?: string;
  data?: {
    movie_count?: number;
    movies?: unknown[];
  };
}

async function fetchYtsMovies(query: string): Promise<YtsApiResponse> {
  const envUrl = process.env.YTS_API_URL?.trim();
  const urls = envUrl ? [envUrl] : DEFAULT_API_URLS;

  let lastError = "Failed to connect to YTS API.";

  for (const baseUrl of urls) {
    try {
      const url = `${baseUrl}?query_term=${encodeURIComponent(query)}`;
      const response = await fetch(url, {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!response.ok) {
        lastError = `${baseUrl} returned HTTP ${response.status}.`;
        continue;
      }

      const payload = (await response.json()) as YtsApiResponse;
      if (payload?.status !== "ok") {
        lastError = payload?.status_message || `Invalid API status from ${baseUrl}.`;
        continue;
      }

      return payload;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  throw new Error(lastError);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  try {
    const payload = await fetchYtsMovies(query);
    const movies = payload.data?.movies;

    if (!Array.isArray(movies) || movies.length === 0) {
      return NextResponse.json({ error: "No movies found" }, { status: 404 });
    }

    return NextResponse.json(movies);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
