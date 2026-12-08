import { NextResponse } from "next/server";
import { getSportsEvent } from "@/lib/sports";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const event = await getSportsEvent(slug);
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  return NextResponse.json(event, {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
