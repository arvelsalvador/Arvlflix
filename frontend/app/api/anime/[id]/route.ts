import { NextResponse } from "next/server";
import { fetchAnimeDetails } from "@/lib/anime";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const animeId = Number(id);

  if (!Number.isInteger(animeId) || animeId <= 0) {
    return NextResponse.json({ error: "Invalid anime ID." }, { status: 400 });
  }

  try {
    const detail = await fetchAnimeDetails(animeId);
    if (!detail) {
      return NextResponse.json({ error: "Anime not found." }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load anime details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
