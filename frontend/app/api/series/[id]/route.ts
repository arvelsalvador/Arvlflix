import { NextResponse } from "next/server";
import { fetchSeriesDetails } from "@/lib/series";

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
    const details = await fetchSeriesDetails(showId);
    if (!details) {
      return NextResponse.json({ error: "Series not found." }, { status: 404 });
    }

    return NextResponse.json(details);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load series details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
