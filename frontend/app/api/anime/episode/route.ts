import { NextResponse } from "next/server";
import { searchAnimeEpisodeTorrents } from "@/lib/anime";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title")?.trim();
  const ep = Number(searchParams.get("ep"));

  if (!title || !Number.isInteger(ep) || ep <= 0) {
    return NextResponse.json(
      { error: "Missing valid title or episode number." },
      { status: 400 }
    );
  }

  try {
    const torrents = await searchAnimeEpisodeTorrents(title, ep);
    return NextResponse.json(torrents);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search episode torrents.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
