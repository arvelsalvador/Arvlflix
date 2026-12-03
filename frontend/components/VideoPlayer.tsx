"use client";

import Image from "next/image";
import { RefObject } from "react";
import logoMark from "@/public/icons/logo-mark.png";
import type { Movie, StreamStats, Torrent } from "@/types/movie";
import { formatRuntime, formatSpeed } from "@/lib/torrent";
import EnhancedVideoPlayer from "@/components/EnhancedVideoPlayer";

interface VideoPlayerProps {
  playerRef: RefObject<HTMLDivElement | null>;
  currentMovie: Movie | null;
  activeTorrent: Torrent | null;
  streamUrl: string | null;
  streamStats: StreamStats | null;
  streamLoading: boolean;
  streamError: string | null;
  onSelectTorrent: (movie: Movie, torrent: Torrent) => void;
  onCancelStream: () => void;
  onClosePlayer: () => void;
}

export default function VideoPlayer({
  playerRef,
  currentMovie,
  activeTorrent,
  streamUrl,
  streamStats,
  streamLoading,
  streamError,
  onSelectTorrent,
  onCancelStream,
  onClosePlayer,
}: VideoPlayerProps) {
  if (!streamLoading && !streamError && !streamUrl) return null;

  const progressPct = streamStats
    ? Math.min(100, Math.max(0, streamStats.progress * 100))
    : 0;
  const runtimeLabel = formatRuntime(currentMovie?.runtime);

  return (
    <section
      ref={playerRef}
      className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-10"
    >
      <div className="rounded-2xl bg-[#101424]/95 border border-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.6)] overflow-hidden">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <Image
              src={logoMark}
              alt=""
              width={26}
              height={26}
              className="h-6 w-6 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                {currentMovie
                  ? `Now Playing: ${currentMovie.title_english}`
                  : "Video Stream"}
              </h2>
              {currentMovie && (
                <p className="text-xs text-slate-400">
                  {[
                    currentMovie.genres?.[0],
                    currentMovie.year,
                    runtimeLabel,
                    currentMovie.rating > 0
                      ? `★ ${currentMovie.rating.toFixed(1)}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quality switcher if multiple torrents exist */}
            {currentMovie?.torrents && currentMovie.torrents.length > 1 && (
              <div className="flex items-center gap-1.5 mr-1">
                {currentMovie.torrents.slice(0, 4).map((t) => {
                  const isActive = activeTorrent?.hash === t.hash;
                  return (
                    <button
                      key={`${t.hash}-${t.quality}`}
                      type="button"
                      disabled={streamLoading}
                      onClick={() => onSelectTorrent(currentMovie, t)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                        isActive
                          ? "bg-[#2F6BFF] text-white"
                          : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14]"
                      }`}
                    >
                      {t.quality || "HD"}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onClosePlayer}
              aria-label="Close player"
              className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-xs font-medium text-slate-300 hover:text-white transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {streamLoading && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#161C33] border border-[#2F6BFF]/30 px-4 py-3.5 mb-4">
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-full border-2 border-[#2F6BFF] border-t-transparent animate-spin shrink-0" />
                <p className="text-sm text-[#9AB5FF]">
                  Connecting to peers and preparing stream...
                </p>
              </div>
              <button
                type="button"
                onClick={onCancelStream}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {streamError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-sm text-red-300 mb-4">
              {streamError}
            </div>
          )}

          {streamUrl && (
            <div className="max-w-5xl mx-auto">
              <div className="w-full aspect-video rounded-xl overflow-hidden border border-white/[0.08] bg-black">
                <EnhancedVideoPlayer
                  src={streamUrl}
                  title={currentMovie?.title_english || "Video Stream"}
                  downloadProgress={streamStats?.progress ?? 0}
                />
              </div>

              {streamStats && (
                <div className="mt-3 space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#7C3AED] transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Speed:{" "}
                      <strong className="text-slate-200">
                        {formatSpeed(streamStats.downloadSpeed)}
                      </strong>{" "}
                      · {streamStats.numPeers} peer
                      {streamStats.numPeers === 1 ? "" : "s"}
                    </span>
                    <span>
                      Buffered:{" "}
                      <strong className="text-slate-200">
                        {progressPct.toFixed(1)}%
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
