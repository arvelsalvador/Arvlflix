"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import type {
  SportsHighlight,
  SportsMirror,
  SportsYoutubeHighlight,
} from "@/lib/sports";

interface SportsPlayerProps {
  slug: string;
  title: string;
  mirrors: SportsMirror[];
  highlights?: SportsHighlight[];
  youtubeHighlights?: SportsYoutubeHighlight[];
  status: string; // 'in' | 'pre' | 'post'
  startsAt: string;
}

const PRE_GAME_UNLOCK_MS = 30 * 60 * 1000; // unlock player 30m before tip-off

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "Starting any moment";
  const totalMinutes = Math.floor(msRemaining / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
  return `Starts in ${Math.max(1, minutes)}m`;
}

export default function SportsPlayer({
  slug,
  title,
  mirrors,
  youtubeHighlights = [],
  status,
  startsAt,
}: SportsPlayerProps) {
  const pathname = usePathname();
  const [activeMirrorIndex, setActiveMirrorIndex] = useState(0);
  const [activeYoutubeIndex, setActiveYoutubeIndex] = useState(0);
  const [playerEngine, setPlayerEngine] = useState<"jw" | "clappr">("jw");
  const [forceLoad, setForceLoad] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sortedMirrors = mirrors;

  const isOnThisMatchPage = pathname === `/sports/${slug}`;

  useEffect(() => {
    const initTimer = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, []);

  const currentMirror = sortedMirrors[activeMirrorIndex];
  const currentYoutube = youtubeHighlights[activeYoutubeIndex];
  const isLive = status === "in";
  const isEnded = status === "post";

  const startMs = Date.parse(startsAt);
  const msUntilStart =
    nowMs !== null && !Number.isNaN(startMs) ? startMs - nowMs : null;

  const isTooEarly =
    !isLive &&
    !isEnded &&
    (msUntilStart === null || msUntilStart > PRE_GAME_UNLOCK_MS);

  const formattedStart = !Number.isNaN(startMs)
    ? new Date(startMs).toLocaleString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  // Finished game: play YouTube highlights or offer direct Highlights & Full Replay links
  if (isEnded) {
    const highlightsQuery = `${title} full game highlights`;
    const replayQuery = `${title} full game replay`;
    const embedSrc = currentYoutube
      ? `https://www.youtube.com/embed/${encodeURIComponent(currentYoutube.videoId)}?rel=0&modestbranding=1&playsinline=1`
      : null;
    const watchUrl = currentYoutube
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(currentYoutube.videoId)}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(highlightsQuery)}`;
    const replayUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(replayQuery)}`;

    return (
      <div ref={rootRef} className="space-y-4">
        <TvRemoteNavigation rootRef={rootRef} />
        {embedSrc ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
            {isOnThisMatchPage && (
              <iframe
                key={currentYoutube?.videoId ?? highlightsQuery}
                src={embedSrc}
                title={currentYoutube?.title ?? `${title} Highlights`}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-[#0b1428] via-[#070d1d] to-[#0b1428] p-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/20 px-3 py-1 text-[11px] font-semibold text-red-300 uppercase">
              Game Ended · Highlights &amp; Replay
            </span>
            <p className="mt-3 text-base font-bold text-white sm:text-lg">
              {title}
            </p>
            <p className="mt-1 max-w-md text-xs sm:text-sm text-zinc-400">
              The live broadcast has ended. Catch the highlights or full game replay on YouTube.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2F6BFF] hover:bg-[#3B7BFF] px-4 py-2 text-xs font-semibold text-white transition"
              >
                <span>Watch Highlights ↗</span>
              </a>
              <a
                href={replayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-4 py-2 text-xs font-semibold text-zinc-200 transition"
              >
                <span>Full Game Replay ↗</span>
              </a>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/20 px-2.5 py-0.5 text-[11px] font-semibold text-red-300 uppercase">
                Highlights &amp; Replay
              </span>
              {currentYoutube && (
                <span className="text-xs text-zinc-400">
                  {currentYoutube.channel}
                  {currentYoutube.duration ? ` · ${currentYoutube.duration}` : ""}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {currentYoutube?.title ?? `${title} — Full Game Highlights`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={replayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
            >
              Full Replay ↗
            </a>
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
            >
              Watch on YouTube ↗
            </a>
          </div>
        </div>

        {youtubeHighlights.length > 1 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              More Highlight Videos ({youtubeHighlights.length})
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {youtubeHighlights.map((video, idx) => {
                const isSelected = idx === activeYoutubeIndex;
                return (
                  <button
                    key={video.videoId}
                    type="button"
                    onClick={() => setActiveYoutubeIndex(idx)}
                    className={`group flex cursor-pointer items-center gap-3 rounded-lg border p-2 text-left transition backdrop-blur-sm ${
                      isSelected
                        ? "border-accent bg-accent/15"
                        : "border-white/10 bg-[#0b1b33]/45 hover:border-white/25"
                    }`}
                  >
                    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded bg-black">
                      <Image
                        src={video.thumbnail}
                        alt=""
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      {video.duration ? (
                        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-semibold text-white">
                          {video.duration}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`line-clamp-2 text-xs font-medium ${
                          isSelected
                            ? "text-white"
                            : "text-zinc-300 group-hover:text-white"
                        }`}
                      >
                        {video.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                        {video.channel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mirrors.length === 0 || !currentMirror) {
    return (
      <div
        ref={rootRef}
        className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-ink-2/40 p-6 text-center"
      >
        <TvRemoteNavigation rootRef={rootRef} />
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
          {isLive ? "Now Showing" : "Not Started Yet"}
        </span>
        <p className="mt-3 text-base font-semibold text-white">
          Waiting for streams
        </p>
        <p className="mt-1 max-w-md text-sm text-zinc-400">
          {isLive
            ? "Mirrors are being checked right now. Refresh in a moment."
            : formattedStart
              ? `Streams appear automatically near tip-off (${formattedStart}).`
              : "Streams appear automatically at tip-off."}
        </p>
      </div>
    );
  }

  if (isTooEarly && !forceLoad) {
    return (
      <div
        ref={rootRef}
        className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-ink-2/70 via-ink to-ink-2/50 p-6 text-center"
      >
        <TvRemoteNavigation rootRef={rootRef} />
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-blue-300 uppercase">
          <span className="size-1.5 rounded-full bg-accent" />
          Not Started Yet
        </span>

        <h2 className="mt-4 text-xl font-bold text-white sm:text-2xl">
          {msUntilStart !== null ? formatCountdown(msUntilStart) : "Showing later"}
        </h2>

        <p className="mt-1.5 max-w-md text-sm text-zinc-400">
          {formattedStart
            ? `Scheduled for ${formattedStart}. Live video feeds usually go online 15–30 minutes before start.`
            : "Live video feeds usually go online 15–30 minutes before start."}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setForceLoad(true)}
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-accent/60 hover:bg-accent/20 hover:text-white"
          >
            Load player anyway ({mirrors.length}{" "}
            {mirrors.length === 1 ? "mirror" : "mirrors"} ready)
          </button>
        </div>
      </div>
    );
  }

  const iframeSrc =
    playerEngine === "clappr"
      ? `${currentMirror.url.split("#")[0]}#player=clappr`
      : currentMirror.url;

  return (
    <div ref={rootRef} className="space-y-4">
      <TvRemoteNavigation rootRef={rootRef} />
      <div>
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
          {isOnThisMatchPage && (
            <iframe
              key={iframeSrc}
              src={iframeSrc}
              title={`${title} — ${currentMirror.label || currentMirror.name || `Mirror ${activeMirrorIndex + 1}`}`}
              className="h-full w-full border-0"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="origin"
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-zinc-400">Mirrors:</span>
          {sortedMirrors.map((mirror, idx) => {
            const label =
              mirror.label || mirror.name || `Mirror ${idx + 1}`;
            const isActive = idx === activeMirrorIndex;
            const isSd =
              mirror.quality?.toUpperCase() === "SD" || /\bSD\b/i.test(label);
            const lang = mirror.language?.toUpperCase() || "EN";
            return (
              <button
                key={`${mirror.url}-${idx}`}
                type="button"
                onClick={() => setActiveMirrorIndex(idx)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                  isActive
                    ? "border-orange-500 bg-zinc-900 text-white shadow-[0_0_0_1px_rgba(249,115,22,0.35)]"
                    : "border-white/10 bg-zinc-900/70 text-zinc-200 hover:border-white/25 hover:bg-zinc-900"
                }`}
              >
                <span>{label}</span>
                {isSd && (
                  <span className="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                    SD
                  </span>
                )}
                <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                  {lang}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500">Player:</span>
          {(["jw", "clappr"] as const).map((engine) => (
            <button
              key={engine}
              type="button"
              onClick={() => setPlayerEngine(engine)}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase transition ${
                playerEngine === engine
                  ? "border-accent bg-accent/20 text-blue-300"
                  : "border-white/15 text-zinc-400 hover:border-white/30 hover:text-white"
              }`}
            >
              {engine}
            </button>
          ))}
          <a
            href={iframeSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
          >
            Open in new tab ↗
          </a>
        </div>
      </div>
    </div>
  );
}
