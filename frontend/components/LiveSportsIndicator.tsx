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
  const remainingCount = Math.max(0, count - sports.length);

  return (
    <div className="w-full max-w-[1540px] mx-auto px-4 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-6 sm:pt-0 sm:pb-6">
      <Link
        href="/sports"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 320px 180px at 3% 28%, rgba(244, 63, 94, 0.16), transparent 70%)",
        }}
        className="group flex w-full lg:w-[54%] lg:max-w-[600px] flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/[0.11] bg-[#0B1329]/95 px-4 py-3.5 sm:px-5 sm:py-4 sm:backdrop-blur-md transition duration-200 hover:border-white/[0.2] hover:shadow-[0_12px_36px_rgba(4,9,24,0.55)]"
      >
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2.5">
            <span
              className="relative inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-500/20"
              aria-hidden="true"
            >
              <span className="size-2 rounded-full bg-[#F43F5E] animate-pulse motion-reduce:animate-none" />
            </span>

            <span className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
              {count} {count === 1 ? "sport" : "sports"} live now
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {sports.map((sp) => (
              <span
                key={sp}
                className="rounded-full bg-[#192646]/90 px-2.5 py-0.5 text-[11px] sm:text-xs font-medium text-[#C8D4EE]"
              >
                {sp}
              </span>
            ))}
            {remainingCount > 0 && (
              <span className="rounded-full border border-white/[0.16] bg-transparent px-2.5 py-0.5 text-[11px] sm:text-xs font-medium text-[#8F9FC4]">
                +{remainingCount} more
              </span>
            )}
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FF0000] px-4 py-2 sm:px-4.5 sm:py-2.5 text-xs sm:text-[13px] font-semibold text-white transition group-hover:bg-[#FF1F1F]">
          <svg
            className="size-3.5 fill-current shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M8 5.14v14l11-7-11-7Z" />
          </svg>
          <span>Watch live</span>
        </span>
      </Link>
    </div>
  );
}
