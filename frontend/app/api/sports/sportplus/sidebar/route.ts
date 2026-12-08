import { NextRequest, NextResponse } from "next/server";
import { getSportplusSidebar } from "@/lib/sportplus";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") ?? "en";
  const sidebar = await getSportplusSidebar(lang);
  return NextResponse.json(sidebar, {
    headers: { "Cache-Control": "no-store" },
  });
}
