import { NextRequest, NextResponse } from "next/server";
import { getSportsEvents } from "@/lib/sports";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const league = request.nextUrl.searchParams.get("league") ?? undefined;
  const events = await getSportsEvents(league);
  return NextResponse.json(events, {
    headers: { "Cache-Control": "no-store" },
  });
}
