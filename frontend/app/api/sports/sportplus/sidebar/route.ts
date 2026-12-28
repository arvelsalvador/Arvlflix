import { NextRequest } from "next/server";
import { createJsonEtagResponse } from "@/lib/httpCache";
import { getSportplusSidebar } from "@/lib/sportplus";
import { getSportplusSnapshotStale } from "@/lib/sportplusFallback";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") ?? "en";
  const sidebar = await getSportplusSidebar(lang);

  return createJsonEtagResponse(request, sidebar, {
    cacheControl: "public, s-maxage=30, stale-while-revalidate=120",
    extraHeaders: getSportplusSnapshotStale() ? { "X-Stale": "1" } : undefined,
  });
}
