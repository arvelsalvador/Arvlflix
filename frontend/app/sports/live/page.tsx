"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import LivePlayer from "@/components/LivePlayer";
import SportsNavbar from "@/components/SportsNavbar";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import { resolveBackendUrl } from "@/lib/backend";

interface Channel {
  id: string;
  name: string;
  league: string;
  quality: "HD" | "SD";
  language: string;
}

const FALLBACK_CHANNELS: Channel[] = [
  { id: "nba-home-hd", name: "NBA Home", league: "NBA", quality: "HD", language: "EN" },
  { id: "nba-home-sd", name: "Home Feed", league: "NBA", quality: "SD", language: "EN" },
  { id: "sports-hd-1", name: "HD Server", league: "NBA", quality: "HD", language: "EN" },
  { id: "sports-hd-2", name: "HD Server 2", league: "NBA", quality: "HD", language: "EN" },
];

export default function LiveSportsProxyPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [channels, setChannels] = useState<Channel[]>(FALLBACK_CHANNELS);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_CHANNELS[0].id);

  useEffect(() => {
    let cancelled = false;
    fetch(resolveBackendUrl("/api/proxy/streams"), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const loaded = data as Channel[];
        setChannels(loaded);
        setSelectedId((prev) =>
          loaded.some((c) => c.id === prev) ? prev : loaded[0].id
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeChannel =
    channels.find((c) => c.id === selectedId) ?? channels[0];

  return (
    <div
      ref={rootRef}
      className="flex min-h-screen flex-col bg-transparent text-white"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      <SportsNavbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/sports"
            className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0b1630]/60 px-4 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition duration-200 hover:border-[#4F8BFF]/55 hover:bg-[#13254d]/80 hover:text-white hover:shadow-[0_0_18px_rgba(79,139,255,0.28)]"
          >
            <svg
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>Back to Live Sports</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-ink-2/60 px-3 py-1 text-[11px] font-semibold text-zinc-300">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            HLS Proxy Active
          </span>
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
            {activeChannel.league}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {activeChannel.name}
          </h1>
        </div>

        <div className="mt-6">
          <LivePlayer streamId={activeChannel.id} title={activeChannel.name} />
        </div>

        {/* Server selector bar matching dark-mode sports aesthetic */}
        <section className="mt-6">
          <p className="mb-3 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
            {activeChannel.league} Servers
          </p>
          <div className="flex flex-wrap gap-2.5">
            {channels.map((channel) => {
              const isActive = channel.id === selectedId;
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => setSelectedId(channel.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "border-orange-500 bg-zinc-900 text-white shadow-[0_0_0_1px_rgba(249,115,22,0.4)]"
                      : "border-white/10 bg-zinc-900/70 text-zinc-200 hover:border-white/25 hover:bg-zinc-900"
                  }`}
                >
                  <span>{channel.name}</span>
                  {channel.quality === "SD" && (
                    <span className="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                      SD
                    </span>
                  )}
                  <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                    {channel.language}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
