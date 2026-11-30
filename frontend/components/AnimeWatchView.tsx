"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import StreamLoader from "@/components/StreamLoader";
import { useMyList } from "@/lib/myList";
import { formatSpeed } from "@/lib/torrent";
import type { StreamStats } from "@/types/movie";
import type {
  AnimeDetailResponse,
  AnimeEpisode,
  AnimeShow,
  AnimeTorrent,
} from "@/types/anime";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

interface AnimeWatchViewProps {
  animeId: string;
}

function readCachedAnime(animeId: string): AnimeShow | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`arvlflix_anime_${animeId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AnimeShow;
    return parsed && String(parsed.id) === String(animeId) ? parsed : null;
  } catch {
    return null;
  }
}

export default function AnimeWatchView({ animeId }: AnimeWatchViewProps) {
  const router = useRouter();
  const { myList } = useMyList();

  const [anime, setAnime] = useState<AnimeShow | null>(() =>
    readCachedAnime(animeId)
  );
  const [episodes, setEpisodes] = useState<AnimeEpisode[]>([]);
  const [allTorrents, setAllTorrents] = useState<AnimeTorrent[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<AnimeEpisode | null>(
    null
  );
  const [selectedTorrent, setSelectedTorrent] = useState<AnimeTorrent | null>(
    null
  );

  const [loading, setLoading] = useState<boolean>(
    () => !readCachedAnime(animeId)
  );
  const [error, setError] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [sourcesLoading, setSourcesLoading] = useState(false);
  const selectedEpNumRef = useRef<number | null>(null);

  // Streaming state
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [infoHash, setInfoHash] = useState<string | null>(null);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState(
    "Connecting to peers & preparing stream..."
  );
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [focusMode, setFocusMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const prefetchedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const hasCached = Boolean(readCachedAnime(animeId));

    const loadAnime = async () => {
      try {
        const res = await fetch(`/api/anime/${encodeURIComponent(animeId)}`);
        const data = (await res.json()) as AnimeDetailResponse & {
          error?: string;
        };

        if (!active) return;

        if (!res.ok || !data?.anime) {
          if (!hasCached) {
            setError(data?.error || "Could not load anime details.");
          }
          setDetailsError(data?.error || "Could not load episodes.");
          return;
        }

        setAnime(data.anime);
        const eps = Array.isArray(data.episodes) ? data.episodes : [];
        const torrents = Array.isArray(data.allTorrents) ? data.allTorrents : [];
        setEpisodes(eps);
        setAllTorrents(torrents);

        const firstPlayable =
          eps.find((e) => e.torrents.length > 0) ?? eps[0] ?? null;
        setSelectedEpisode(firstPlayable);
        setSelectedTorrent(
          firstPlayable?.torrents[0] ?? torrents[0] ?? null
        );
      } catch {
        if (active) setDetailsError("Network error while loading episodes.");
        if (active && !hasCached) {
          setError("Network error while loading anime details.");
        }
      } finally {
        if (active) {
          setLoading(false);
          setDetailsLoading(false);
        }
      }
    };

    loadAnime();
    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, [animeId]);

  // Pre-warm the selected anime release in the background while user views the page
  useEffect(() => {
    if (!anime || !selectedTorrent || streamUrl || streamLoading) return;
    const epNum =
      anime.type.toLowerCase() === "movie" ? undefined : selectedEpisode?.number;
    const key = `${selectedTorrent.infoHash}:${epNum ?? "movie"}`;
    if (prefetchedKeyRef.current === key) return;
    prefetchedKeyRef.current = key;

    const controller = new AbortController();
    fetch(`${BACKEND_URL}/api/prefetch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        magnetLink: selectedTorrent.magnet_url,
        torrentUrl: selectedTorrent.torrent_url,
        episodeNumber: epNum,
      }),
      signal: controller.signal,
    }).catch(() => {
      // Silent best-effort prefetch
    });

    return () => controller.abort();
  }, [anime, selectedEpisode, selectedTorrent, streamUrl, streamLoading]);

  // Poll live torrent stats
  useEffect(() => {
    if (!infoHash) return;
    let active = true;

    const fetchStats = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/status/${infoHash}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active) {
          setStreamStats({
            progress: data.progress ?? 0,
            downloadSpeed: data.downloadSpeed ?? 0,
            numPeers: data.numPeers ?? 0,
          });
        }
      } catch {
        // ignore transient polling errors
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [infoHash]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
        setShowTrailer(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startStream = useCallback(
    async (episode: AnimeEpisode | null, preferred?: AnimeTorrent) => {
      const pool = episode?.torrents.length ? episode.torrents : allTorrents;
      const first = preferred ?? selectedTorrent ?? pool[0];
      if (!first) {
        setStreamError("No Nyaa torrent stream found for this episode yet.");
        return;
      }

      const candidates = [
        first,
        ...pool.filter((t) => t.infoHash !== first.infoHash),
      ].slice(0, 3);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setStreamError(null);
      setStreamLoading(true);

      let lastErr = "No active peers found for this anime stream right now.";

      try {
        for (let i = 0; i < candidates.length; i++) {
          const candidate = candidates[i];
          const prev = i > 0 ? candidates[i - 1] : null;
          setSelectedTorrent(candidate);
          setStreamStatusText(
            prev
              ? `No active peers for ${prev.quality} — trying next release...`
              : `Connecting to peers${episode ? ` for Episode ${episode.number}` : ""}...`
          );

          const res = await fetch(`${BACKEND_URL}/api/stream`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              magnetLink: candidate.magnet_url,
              torrentUrl: candidate.torrent_url,
              episodeNumber:
                anime?.type?.toLowerCase() === "movie"
                  ? undefined
                  : episode?.number,
            }),
            signal: controller.signal,
          });

          let data: {
            streamUrl?: string;
            infoHash?: string;
            error?: string;
          } | null = null;
          try {
            data = await res.json();
          } catch {
            // ignore non-JSON
          }

          if (res.ok && data?.streamUrl) {
            setStreamUrl(data.streamUrl);
            setVideoBuffering(true);
            setInfoHash(data.infoHash ?? null);
            return;
          }

          // Non-JSON 5xx from Next.js proxy means the backend on port 3001 is down/unreachable
          if (!data && res.status >= 500) {
            setStreamError(
              "Streaming backend on port 3001 is not running. Please launch start-app.bat."
            );
            return;
          }

          lastErr =
            data?.error || "Timed out finding active peers for this release.";
        }

        setStreamError(lastErr);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStreamError(
          "Could not connect to streaming backend. Make sure the backend server is running on port 3001."
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamLoading(false);
          setStreamStatusText("Connecting to peers & preparing stream...");
        }
      }
    },
    [allTorrents, anime, selectedTorrent]
  );

  const handleSelectEpisode = (ep: AnimeEpisode) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSelectedEpisode(ep);
    setSelectedTorrent(ep.torrents[0] ?? allTorrents[0] ?? null);
    setStreamUrl(null);
    setInfoHash(null);
    setStreamStats(null);
    setStreamError(null);
    setStreamLoading(false);
    setVideoBuffering(false);

    // If this episode had no direct match in the initial top-50 RSS results, look it up on demand
    selectedEpNumRef.current = ep.number;
    setSourcesLoading(false);
    if (ep.torrents.length === 0 && anime?.title) {
      setSourcesLoading(true);
      fetch(
        `/api/anime/episode?title=${encodeURIComponent(anime.title)}&ep=${ep.number}`
      )
        .then((r) => (r.ok ? r.json() : []))
        .then((found: AnimeTorrent[]) => {
          if (selectedEpNumRef.current !== ep.number) return;
          if (!Array.isArray(found) || found.length === 0) return;
          setEpisodes((prev) =>
            prev.map((item) =>
              item.number === ep.number ? { ...item, torrents: found } : item
            )
          );
          setSelectedEpisode((cur) =>
            cur && cur.number === ep.number ? { ...cur, torrents: found } : cur
          );
          setSelectedTorrent(found[0]);
        })
        .catch(() => {
          // keep fallback batch torrents
        })
        .finally(() => {
          if (selectedEpNumRef.current === ep.number) setSourcesLoading(false);
        });
    }
  };

  const handleCancelStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamLoading(false);
    setStreamError(null);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies" || tab === "series" || tab === "anime")
      router.push(`/${tab}`);
    else router.push(`/?tab=${tab}`);
  };

  const progressPct = streamStats
    ? Math.min(100, Math.max(0, streamStats.progress * 100))
    : 0;
  const ratingPct = anime?.rating
    ? Math.min(100, Math.max(0, (anime.rating / 10) * 100))
    : 0;
  const backdropUrl = anime?.backdrop || anime?.poster || "";
  const activeTorrents = selectedEpisode?.torrents.length
    ? selectedEpisode.torrents
    : allTorrents;
  const epLabel = selectedEpisode
    ? anime?.type?.toLowerCase() === "movie"
      ? "MOVIE"
      : `EP ${selectedEpisode.number}`
    : "ANIME";

  return (
    <div className="min-h-screen bg-[#080A12] text-white flex flex-col">
      {focusMode && (
        <div
          onClick={() => setFocusMode(false)}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/88 backdrop-blur-xs transition-opacity cursor-pointer"
        />
      )}

      <div className="relative z-30">
        <Navbar
          activeTab="anime"
          myListCount={myList.length}
          onSelectTab={handleSelectNavTab}
          onSearchIconClick={() => router.push("/?focusSearch=1")}
        />
      </div>

      <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        {loading && !anime ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="aspect-video w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
              <div className="h-44 w-full rounded-2xl arvl-shimmer border border-white/[0.06]" />
            </div>
            <div className="lg:col-span-4 xl:col-span-3">
              <div className="h-[520px] w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
            </div>
          </div>
        ) : error || !anime ? (
          <div className="max-w-xl mx-auto mt-12 rounded-2xl bg-[#101424] border border-white/[0.08] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Anime unavailable</h1>
            <p className="mt-2 text-sm text-slate-400">
              {error || "We couldn't find that anime right now."}
            </p>
            <Link
              href="/?tab=anime"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-sm font-semibold text-white transition"
            >
              ← Back to Anime
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Player Stage + Utility Bar + Episodes */}
            <div
              className={`lg:col-span-8 xl:col-span-9 flex flex-col ${
                focusMode ? "relative z-50" : ""
              }`}
            >
              {/* 16:9 Player Frame */}
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
                {streamUrl ? (
                  <>
                    <video
                      key={streamUrl}
                      controls
                      autoPlay
                      preload="auto"
                      poster={backdropUrl || undefined}
                      src={streamUrl}
                      onLoadStart={() => setVideoBuffering(true)}
                      onWaiting={() => setVideoBuffering(true)}
                      onStalled={() => setVideoBuffering(true)}
                      onCanPlay={() => setVideoBuffering(false)}
                      onPlaying={() => setVideoBuffering(false)}
                      onError={() => setVideoBuffering(false)}
                      className="h-full w-full bg-black object-contain"
                    />
                    {videoBuffering && (
                      <StreamLoader
                        overlay
                        label={`Buffering ${epLabel}...`}
                        sublabel={
                          streamStats
                            ? `${formatSpeed(streamStats.downloadSpeed)} · ${streamStats.numPeers} peer${streamStats.numPeers === 1 ? "" : "s"} · ${progressPct.toFixed(1)}% buffered`
                            : selectedTorrent?.quality || undefined
                        }
                      />
                    )}
                  </>
                ) : (
                  <>
                    {backdropUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={backdropUrl}
                        alt={anime.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover object-center"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />

                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                      {(detailsLoading && !selectedEpisode) || sourcesLoading ? (
                        <StreamLoader
                          label={sourcesLoading ? `Finding sources for ${epLabel}...` : "Loading episodes..."}
                          sublabel="Please wait a moment"
                        />
                      ) : detailsError && !selectedEpisode ? (
                        <div className="rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{detailsError}</p>
                          <button type="button" onClick={() => window.location.reload()} className="mt-3 px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer">Retry</button>
                        </div>
                      ) : streamLoading ? (
                        <StreamLoader
                          label={streamStatusText}
                          sublabel={
                            selectedTorrent
                              ? [
                                  selectedTorrent.quality,
                                  selectedTorrent.size,
                                  `${selectedTorrent.seeds} seeds`,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")
                              : undefined
                          }
                          onCancel={handleCancelStream}
                        />
                      ) : streamError ? (
                        <div className="flex flex-col items-center gap-3 rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{streamError}</p>
                          <button
                            type="button"
                            onClick={() => startStream(selectedEpisode)}
                            className="px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                          >
                            Try Again
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startStream(selectedEpisode)}
                          disabled={!selectedTorrent}
                          className="group flex flex-col items-center gap-3 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-[#2F6BFF] group-hover:bg-[#3B7BFF] group-hover:scale-105 text-white flex items-center justify-center shadow-[0_0_45px_rgba(47,107,255,0.65)] ring-4 ring-white/15 transition-all duration-200">
                            <svg
                              className="h-7 w-7 sm:h-9 sm:w-9 fill-current ml-1"
                              viewBox="0 0 24 24"
                            >
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </span>
                          <span className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                            {selectedTorrent
                              ? `PLAY ${epLabel}`
                              : selectedEpisode ? "NO NYAA STREAM FOUND" : "SELECT AN EPISODE"}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 py-4">
                      <h1 className="text-base sm:text-lg font-bold text-white drop-shadow line-clamp-1">
                        {anime.title}
                        {selectedEpisode &&
                        anime.type.toLowerCase() !== "movie"
                          ? ` — Ep ${selectedEpisode.number}: ${selectedEpisode.title}`
                          : ""}
                      </h1>
                      {selectedTorrent && (
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300">
                          <span>★</span>
                          <span>
                            NYAA · {selectedTorrent.quality}
                          </span>
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Live buffer bar */}
              {streamUrl && streamStats && (
                <div className="mt-3 rounded-xl bg-[#101424]/90 border border-white/[0.08] px-4 py-2.5 space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#60A5FA] transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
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

              {/* Utility & Quality Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101424]/85 border border-white/[0.08] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      focusMode
                        ? "bg-[#2F6BFF] text-white"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <span>{focusMode ? "Exit Focus" : "Focus"}</span>
                  </button>

                  {anime.trailer_youtube_id && (
                    <button
                      type="button"
                      onClick={() => setShowTrailer(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                    >
                      <span>Trailer</span>
                    </button>
                  )}
                </div>

                {activeTorrents.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">
                      Release:
                    </span>
                    {activeTorrents.slice(0, 4).map((t) => {
                      const isSelected =
                        selectedTorrent?.infoHash === t.infoHash;
                      return (
                        <button
                          key={t.infoHash}
                          type="button"
                          disabled={streamLoading}
                          title={`${t.title} (${t.seeds} seeds)`}
                          onClick={() => {
                            setSelectedTorrent(t);
                            if (streamUrl) {
                              startStream(selectedEpisode, t);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                            isSelected
                              ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                              : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                          }`}
                        >
                          {t.quality}
                          {t.size ? (
                            <span className="ml-1 opacity-75 font-normal">
                              {t.size}
                            </span>
                          ) : null}
                          <span className="ml-1 text-emerald-300/90 font-normal">
                            · {t.seeds}s
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Episodes Selector */}
              {episodes.length > 0 && anime.type.toLowerCase() !== "movie" && (
                <section className="mt-6 rounded-2xl bg-[#111524] border border-white/[0.08] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      Episodes
                    </h2>
                    <span className="text-xs text-slate-400">
                      {episodes.filter((e) => e.torrents.length > 0).length} of{" "}
                      {episodes.length} matched on Nyaa.si
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {episodes.map((ep) => {
                      const isSelected = selectedEpisode?.number === ep.number;
                      const hasDirectStream = ep.torrents.length > 0;
                      return (
                        <button
                          key={ep.number}
                          type="button"
                          onClick={() => handleSelectEpisode(ep)}
                          className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                            isSelected
                              ? "bg-[#2F6BFF]/20 border-[#2F6BFF]/70 text-white"
                              : "bg-white/[0.03] border-white/[0.07] text-slate-200 hover:bg-white/[0.07] hover:border-white/15"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#7AA4FF] tabular-nums">
                              EP {String(ep.number).padStart(2, "0")}
                            </span>
                            {hasDirectStream ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                                {ep.torrents[0].quality} · {ep.torrents[0].seeds}s
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">
                                Fallback
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-white line-clamp-1 mt-1">
                            {ep.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* RIGHT: Anime Info Sidebar */}
            <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
              <div className="relative rounded-2xl bg-[#111524] border border-white/[0.08] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
                <div className="relative p-5 space-y-5">
                  <div className="flex gap-4">
                    <div className="shrink-0 w-24 sm:w-[104px] aspect-[2/3] rounded-xl overflow-hidden bg-[#181E34] border border-white/10 shadow-lg">
                      {anime.poster && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={anime.poster}
                          alt={anime.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-extrabold text-white leading-snug line-clamp-2">
                        {anime.title}
                      </h2>
                      {anime.title_japanese && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                          {anime.title_japanese}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {anime.rating > 0 && (
                          <span className="inline-flex items-center rounded overflow-hidden border border-amber-400/40 font-bold">
                            <span className="bg-amber-400 text-black px-1.5 py-0.5 leading-none">
                              Score
                            </span>
                            <span className="bg-black/60 text-amber-300 px-1.5 py-0.5 leading-none">
                              {anime.rating.toFixed(1)}
                            </span>
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-200 font-semibold leading-none">
                          {anime.type}
                        </span>
                        {anime.year > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                            {anime.year}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] leading-relaxed text-slate-300/90 line-clamp-6">
                    {anime.synopsis}
                  </p>

                  <dl className="space-y-2.5 border-t border-white/[0.07] pt-4 text-xs">
                    {anime.genres.length > 0 && (
                      <div className="grid grid-cols-[76px_1fr] items-start gap-2">
                        <dt className="text-slate-500 pt-0.5">Genres</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          {anime.genres.map((g) => (
                            <span
                              key={g}
                              className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-medium text-slate-200"
                            >
                              {g}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}
                    {anime.studios.length > 0 && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Studio</dt>
                        <dd className="text-slate-200 font-medium">
                          {anime.studios.join(", ")}
                        </dd>
                      </div>
                    )}
                    {anime.status && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Status</dt>
                        <dd className="text-slate-200 font-medium">
                          {anime.status}
                        </dd>
                      </div>
                    )}
                    {anime.duration && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Duration</dt>
                        <dd className="text-slate-200 font-medium">
                          {anime.duration}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {anime.rating > 0 && (
                    <div className="border-t border-white/[0.07] pt-4 flex items-center gap-3">
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-amber-400 text-sm">★</span>
                        <span className="text-sm font-bold text-white">
                          {anime.rating.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-slate-500">/10</span>
                      </div>

                      <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#60A5FA]"
                          style={{ width: `${ratingPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#111524] border border-white/[0.08] p-4 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  Share this anime and let others know!
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span>{copied ? "Link Copied!" : "Copy Link"}</span>
                  </button>
                  {anime.url && (
                    <a
                      href={anime.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF]/20 hover:bg-[#2F6BFF]/30 border border-[#2F6BFF]/40 text-xs font-semibold text-[#9AB5FF] transition"
                    >
                      <span>AniList Page</span>
                    </a>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Trailer Modal */}
      {showTrailer && anime?.trailer_youtube_id && (
        <div
          onClick={() => setShowTrailer(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-2xl overflow-hidden bg-[#0E1220] border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-sm font-semibold text-white">
                {anime.title} — Official Trailer
              </span>
              <button
                type="button"
                onClick={() => setShowTrailer(false)}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${anime.trailer_youtube_id}?autoplay=1`}
                title={`${anime.title} Trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
