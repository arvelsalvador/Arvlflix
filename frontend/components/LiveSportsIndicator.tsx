"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { SportplusFixture, SportplusMatchesResponse } from "@/lib/sportplus";

const POLL_INTERVAL_MS = 60_000;

export default function LiveSportsIndicator() {
  const [liveEvents, setLiveEvents] = useState<SportplusFixture[]>([]);

  useEffect(() => {
    let cancelled = false;

    const fetchLive = async () => {
      try {
        const res = await fetch("/api/sports/sportplus/matches", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as SportplusMatchesResponse;
        if (cancelled || !Array.isArray(data?.items)) return;
        const live = data.items.filter((e) => {
          if (!e.is_live) return false;
          const sp = (e.sport_name || "").toLowerCase();
          return sp !== "iptv live" && sp !== "24/7 streams";
        });
        setLiveEvents(live);
      } catch {
        // Ignore transient network errors
      }
    };

    void fetchLive();
    const timer = window.setInterval(() => {
      if (!document.hidden) void fetchLive();
    }, POLL_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (!document.hidden) void fetchLive();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  if (liveEvents.length === 0) return null;

  const sports = [
    ...new Set(
      liveEvents
        .map((e) => (e.sport_name || "Sports").trim())
        .filter((s) => s.toLowerCase() !== "24/7 streams")
    ),
  ].slice(0, 4);
  const count = liveEvents.length;

  return (
    <div className="w-full max-w-[1540px] mx-auto px-4 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-6 sm:pt-0 sm:pb-6">
      <Link
        href="/sports"
        className="group flex w-full lg:w-[54%] lg:max-w-[600px] flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-red-500/30 bg-gradient-to-r from-[#190c1c]/95 via-[#0c1631]/95 to-[#0a152e]/95 sm:from-[#190c1c]/80 sm:via-[#0c1631]/80 sm:to-[#0a152e]/80 px-3.5 py-2.5 sm:px-5 sm:py-3 sm:backdrop-blur-md transition duration-200 hover:border-red-400/55 hover:shadow-[0_10px_32px_rgba(239,68,68,0.18)]"
      >
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
          <span className="relative flex size-2.5 sm:size-3 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex size-2.5 sm:size-3 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]" />
          </span>

          <span className="text-xs font-bold text-white sm:text-base">
            {count} {count === 1 ? "sport" : "sports"} live now!
          </span>

          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            {sports.map((sp) => (
              <span
                key={sp}
                className="rounded-md border border-[#4F8BFF]/30 bg-[#13254d]/85 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold tracking-wider text-[#8AB4FF] uppercase"
              >
                {sp}
              </span>
            ))}
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-full bg-[#4F8BFF] px-3.5 py-1.5 sm:px-4 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-[0_0_16px_rgba(79,139,255,0.4)] transition group-hover:bg-[#3B7BFF]">
          <span>Watch live</span>
          <span aria-hidden="true">&rarr;</span>
        </span>
      </Link>
    </div>
  );
}
