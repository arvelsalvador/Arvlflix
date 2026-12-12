"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import EmbedServerHint from "@/components/EmbedServerHint";
import { useLowEndMode } from "@/lib/lowEndMode";
import type {
  SportsHighlight,
  SportsMirror,
  SportsYoutubeHighlight,
} from "@/lib/sports";

const SPORTS_QUALITY_PREF_KEY = "arvlflix_sports_quality_pref";

function isSdMirror(mirror: SportsMirror): boolean {
  if (mirror.quality?.toUpperCase() === "SD") return true;
  const combined = `${mirror.label ?? ""} ${mirror.name ?? ""} ${mirror.url ?? ""}`;
  return /\bSD\b|540p|480p|360p|low[-_\s]?res/i.test(combined);
}

function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
  };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = (conn.effectiveType || "").toLowerCase();
  if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
  if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 3) {
    return true;
  }
  return false;
}

interface SportsPlayerProps {
  slug: string;
  title: string;
  mirrors: SportsMirror[];
  highlights?: SportsHighlight[];
  youtubeHighlights?: SportsYoutubeHighlight[];
  status: string; // 'in' | 'pre' | 'post'
  startsAt: string;
}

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
  const { lowEndMode } = useLowEndMode();
  const [activeMirrorIndex, setActiveMirrorIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [activeYoutubeIndex, setActiveYoutubeIndex] = useState(0);
  const [playerEngine, setPlayerEngine] = useState<"jw" | "clappr">("jw");
  const [sdPref, setSdPref] = useState<"auto" | "sd" | "hd">(() => {
    if (typeof window === "undefined") return "auto";
    try {
      const raw = window.localStorage.getItem(SPORTS_QUALITY_PREF_KEY);
      return raw === "sd" || raw === "hd" ? raw : "auto";
    } catch {
      return "auto";
    }
  });
  const [nowMs, setNowMs] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const preferSd = sdPref === "sd" || (sdPref === "auto" && (lowEndMode || isSlowConnection()));
  const hasSdMirror = useMemo(() => mirrors.some(isSdMirror), [mirrors]);

  const sortedMirrors = useMemo(() => {
    if (!preferSd) return mirrors;
    const sd: SportsMirror[] = [];
    const hd: SportsMirror[] = [];
    for (const m of mirrors) {
      if (isSdMirror(m)) sd.push(m);
      else hd.push(m);
    }
    return [...sd, ...hd];
  }, [mirrors, preferSd]);

  const toggleSdFirst = () => {
    const next = preferSd ? "hd" : "sd";
    setSdPref(next);
    setActiveMirrorIndex(0);
    try {
      window.localStorage.setItem(SPORTS_QUALITY_PREF_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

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
  const isUpcoming = !isLive && !isEnded;

  const startMs = Date.parse(startsAt);
  const msUntilStart =
    nowMs !== null && !Number.isNaN(startMs) ? startMs - nowMs : null;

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

  if (isUpcoming) {
    return (
      <div
        ref={rootRef}
        className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-ink-2/70 via-ink to-ink-2/50 p-6 text-center"
      >
        <TvRemoteNavigation rootRef={rootRef} />
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-blue-300 uppercase">
          <span className="size-1.5 rounded-full bg-accent" />
          Upcoming
        </span>

        <h2 className="mt-4 text-xl font-bold text-white sm:text-2xl">
          {msUntilStart !== null ? formatCountdown(msUntilStart) : "Upcoming game"}
        </h2>

        <p className="mt-1.5 max-w-md text-sm text-zinc-400">
          {formattedStart
            ? `Scheduled for ${formattedStart}. This game becomes playable once its status turns live.`
            : "This game becomes playable once its status turns live."}
        </p>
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
          Now Showing
        </span>
        <p className="mt-3 text-base font-semibold text-white">
          Waiting for streams
        </p>
        <p className="mt-1 max-w-md text-sm text-zinc-400">
          Mirrors are being checked right now. Refresh in a moment.
        </p>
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
            <>
              <iframe
                key={`${iframeSrc}::${reloadNonce}`}
                src={iframeSrc}
                title={`${title} — ${currentMirror.label || currentMirror.name || `Mirror ${activeMirrorIndex + 1}`}`}
                className="h-full w-full border-0"
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="origin"
              />
              <EmbedServerHint
                servers={sortedMirrors.map(
                  (mirror, idx) => mirror.label || mirror.name || `Mirror ${idx + 1}`,
                )}
                selectedServer={activeMirrorIndex}
                onSelectServer={setActiveMirrorIndex}
                onReload={() => setReloadNonce((n) => n + 1)}
              />
            </>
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

        <div className="flex flex-wrap items-center gap-2">
          {hasSdMirror && (
            <button
              type="button"
              onClick={toggleSdFirst}
              title="Prefer lower-resolution SD mirrors for smoother playback on slower internet"
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                preferSd
                  ? "border-emerald-500/70 bg-emerald-600/20 text-emerald-300"
                  : "border-white/15 text-zinc-400 hover:border-white/30 hover:text-white"
              }`}
            >
              {preferSd ? "SD First: ON" : "SD First: OFF"}
            </button>
          )}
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
