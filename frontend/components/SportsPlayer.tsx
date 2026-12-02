"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import LivePlayer from "@/components/LivePlayer";
import type { SportsHighlight, SportsMirror } from "@/lib/sports";

interface MergedHighlightChapter {
  id: string;
  headline: string;
  startSeconds: number;
  duration: number;
  thumbnail: string | null;
}

interface MergedHighlightsPayload {
  url: string;
  totalDuration: number;
  clipCount: number;
  chapters: MergedHighlightChapter[];
}

interface SportsPlayerProps {
  slug: string;
  title: string;
  mirrors: SportsMirror[];
  highlights?: SportsHighlight[];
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

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function SportsPlayer({
  slug,
  title,
  mirrors,
  highlights = [],
  status,
  startsAt,
}: SportsPlayerProps) {
  const [activeMirrorIndex, setActiveMirrorIndex] = useState(0);
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [playerEngine, setPlayerEngine] = useState<"jw" | "clappr">("jw");
  const [forceLoad, setForceLoad] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [mergedStatus, setMergedStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [mergedData, setMergedData] = useState<MergedHighlightsPayload | null>(
    null
  );
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const mergedVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const currentMirror = mirrors[activeMirrorIndex];
  const currentClip = highlights[activeClipIndex];
  const isLive = status === "in";
  const isEnded = status === "post";

  // Request backend to merge all highlight plays into 1 full-game highlight video
  useEffect(() => {
    if (!isEnded || highlights.length === 0 || !slug) return;
    let cancelled = false;
    setMergedStatus("loading");
    setMergedData(null);
    setActiveChapterIndex(0);

    fetch(`/api/sports/events/${encodeURIComponent(slug)}/highlights/merged`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as MergedHighlightsPayload;
      })
      .then((payload) => {
        if (cancelled) return;
        setMergedData(payload);
        setMergedStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setMergedStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [isEnded, highlights.length, slug]);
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

  // Finished game with full-game merged highlight reel
  if (isEnded && highlights.length > 0) {
    if (mergedStatus === "loading" || mergedStatus === "idle") {
      return (
        <div className="space-y-4">
          <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0b1b33]/55 p-6 text-center backdrop-blur-sm">
            <div className="size-9 animate-spin rounded-full border-2 border-white/20 border-t-accent" />
            <p className="mt-4 text-base font-semibold text-white">
              Preparing Full Game Highlights
            </p>
            <p className="mt-1 max-w-md text-sm text-zinc-400">
              Merging {highlights.length}{" "}
              {highlights.length === 1 ? "play" : "plays"} into 1 continuous
              highlight video...
            </p>
          </div>
        </div>
      );
    }

    if (mergedStatus === "ready" && mergedData) {
      const activeChapter =
        mergedData.chapters[activeChapterIndex] ?? mergedData.chapters[0];

      const handleTimeUpdate = () => {
        const video = mergedVideoRef.current;
        if (!video || mergedData.chapters.length === 0) return;
        const t = video.currentTime;
        let idx = 0;
        for (let i = 0; i < mergedData.chapters.length; i++) {
          if (t >= mergedData.chapters[i].startSeconds - 0.25) {
            idx = i;
          } else {
            break;
          }
        }
        setActiveChapterIndex(idx);
      };

      const seekToChapter = (idx: number, startSeconds: number) => {
        setActiveChapterIndex(idx);
        const video = mergedVideoRef.current;
        if (!video) return;
        video.currentTime = startSeconds;
        void video.play().catch(() => {});
      };

      return (
        <div className="space-y-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
            <video
              ref={mergedVideoRef}
              key={mergedData.url}
              src={mergedData.url}
              poster={
                mergedData.chapters[0]?.thumbnail ||
                highlights[0]?.thumbnail ||
                undefined
              }
              controls
              playsInline
              preload="metadata"
              onTimeUpdate={handleTimeUpdate}
              className="h-full w-full bg-black object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300 uppercase">
                  Full Game Highlights
                </span>
                <span className="text-xs text-zinc-400">
                  {mergedData.clipCount}{" "}
                  {mergedData.clipCount === 1 ? "play" : "plays"} merged into 1
                  video
                </span>
              </div>
              {activeChapter && (
                <p className="mt-1.5 text-sm font-semibold text-white">
                  {activeChapter.headline}
                </p>
              )}
            </div>
            {mergedData.totalDuration > 0 && (
              <span className="text-xs font-medium text-zinc-400">
                Total {formatDuration(mergedData.totalDuration)}
              </span>
            )}
          </div>

          {mergedData.chapters.length > 1 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Plays Included ({mergedData.chapters.length})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mergedData.chapters.map((chapter, idx) => {
                  const isSelected = idx === activeChapterIndex;
                  return (
                    <button
                      key={`${chapter.id}-${idx}`}
                      type="button"
                      onClick={() => seekToChapter(idx, chapter.startSeconds)}
                      className={`group flex cursor-pointer items-center gap-3 rounded-lg border p-2 text-left transition backdrop-blur-sm ${
                        isSelected
                          ? "border-accent bg-accent/15"
                          : "border-white/10 bg-[#0b1b33]/45 hover:border-white/25"
                      }`}
                    >
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded bg-black">
                        {chapter.thumbnail && (
                          <Image
                            src={chapter.thumbnail}
                            alt=""
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-semibold text-white">
                          {formatDuration(chapter.startSeconds) || "0:00"}
                        </span>
                      </div>
                      <p
                        className={`line-clamp-2 text-xs font-medium ${
                          isSelected
                            ? "text-white"
                            : "text-zinc-300 group-hover:text-white"
                        }`}
                      >
                        {chapter.headline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    // Fallback if ffmpeg merge failed: auto-advancing seamless playlist
    if (currentClip) {
      return (
        <div className="space-y-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
            <video
              key={currentClip.mp4Url}
              src={currentClip.mp4Url}
              poster={currentClip.thumbnail || undefined}
              controls
              playsInline
              preload="metadata"
              onEnded={() => {
                if (activeClipIndex < highlights.length - 1) {
                  setActiveClipIndex((prev) => prev + 1);
                }
              }}
              className="h-full w-full bg-black object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300 uppercase">
                Full Game Highlights
              </span>
              <p className="mt-1 text-sm font-semibold text-white">
                {currentClip.headline}
              </p>
            </div>
            {currentClip.duration ? (
              <span className="text-xs text-zinc-400">
                {formatDuration(currentClip.duration)}
              </span>
            ) : null}
          </div>

          {highlights.length > 1 && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
              {highlights.map((clip, idx) => {
                const isSelected = idx === activeClipIndex;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => setActiveClipIndex(idx)}
                    className={`group flex cursor-pointer items-center gap-3 rounded-lg border p-2 text-left transition backdrop-blur-sm ${
                      isSelected
                        ? "border-accent bg-accent/15"
                        : "border-white/10 bg-[#0b1b33]/45 hover:border-white/25"
                    }`}
                  >
                    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded bg-black">
                      {clip.thumbnail && (
                        <Image
                          src={clip.thumbnail}
                          alt=""
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      )}
                      {clip.duration ? (
                        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-semibold text-white">
                          {formatDuration(clip.duration)}
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`line-clamp-2 text-xs font-medium ${
                        isSelected
                          ? "text-white"
                          : "text-zinc-300 group-hover:text-white"
                      }`}
                    >
                      {clip.headline}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }
  }

  // Finished game with no highlights available yet
  if (isEnded) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-ink-2/40 p-6 text-center">
        <span className="rounded-full border border-zinc-500/30 bg-zinc-500/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
          Broadcast Ended
        </span>
        <p className="mt-3 text-base font-semibold text-white">
          No highlights available yet
        </p>
        <p className="mt-1 max-w-md text-sm text-zinc-400">
          This game has finished and no ESPN recap clips were published for this
          matchup yet.
        </p>
      </div>
    );
  }

  if (mirrors.length === 0 || !currentMirror) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-ink-2/40 p-6 text-center">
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
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-ink-2/70 via-ink to-ink-2/50 p-6 text-center">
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

  const isProxiedHls =
    Boolean(currentMirror.is_hls) ||
    currentMirror.url.startsWith("/api/proxy/") ||
    /\.m3u8(\?|$)/i.test(currentMirror.url);

  const iframeSrc =
    playerEngine === "clappr"
      ? `${currentMirror.url.split("#")[0]}#player=clappr`
      : currentMirror.url;

  return (
    <div className="space-y-4">
      {isProxiedHls && currentMirror.id !== undefined ? (
        <LivePlayer
          streamId={String(currentMirror.id)}
          title={currentMirror.label || currentMirror.name || title}
          proxyBaseUrl=""
          proxyPathPrefix="/api/proxy"
        />
      ) : (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
          <iframe
            key={iframeSrc}
            src={iframeSrc}
            title={`${title} — ${currentMirror.label || currentMirror.name || `Mirror ${activeMirrorIndex + 1}`}`}
            className="h-full w-full border-0"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-zinc-400">Mirrors:</span>
          {mirrors.map((mirror, idx) => {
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

        {!isProxiedHls && (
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
        )}
      </div>
    </div>
  );
}
