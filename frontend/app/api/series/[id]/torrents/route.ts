import { NextResponse } from "next/server";
import { fetchEpisodeTorrents } from "@/lib/series";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await params;
  const { searchParams } = new URL(request.url);
  const imdb = searchParams.get("imdb") ?? "";
  const season = Number(searchParams.get("season"));
  const episode = Number(searchParams.get("episode"));
  const title = searchParams.get("title") ?? undefined;
  if (!imdb || !Number.isFinite(season) || !Number.isFinite(episode)) {
    return NextResponse.json(
      { error: "Missing imdb, season or episode." },
      { status: 400 }
    );
  }
  const torrents = await fetchEpisodeTorrents(imdb, season, episode, title);
  return NextResponse.json({ torrents });
}
