import { NextResponse } from "next/server";
import {
  enrichSeriesDetailsWithTorrents,
  fetchSeriesDetails,
} from "@/lib/series";
import { fetchTmdbSeriesDetails, movieIdToTmdbId } from "@/lib/tmdb";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const showId = Number(id);

  if (!Number.isInteger(showId) || showId <= 0) {
    return NextResponse.json({ error: "Invalid series ID." }, { status: 400 });
  }

  try {
    const tmdbId = movieIdToTmdbId(showId);
    const rawDetails = tmdbId
      ? await fetchTmdbSeriesDetails(tmdbId)
      : await fetchSeriesDetails(showId);
    if (!rawDetails) {
      return NextResponse.json({ error: "Series not found." }, { status: 404 });
    }
    const details = tmdbId
      ? await enrichSeriesDetailsWithTorrents(rawDetails)
      : rawDetails;

    return NextResponse.json(details, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load series details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
