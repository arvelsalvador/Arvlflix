"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import StreamLoader from "@/components/StreamLoader";
import { useMyList } from "@/lib/myList";
import { formatSpeed } from "@/lib/torrent";
import { formatBytes } from "@/lib/series";
import type { StreamStats } from "@/types/movie";
import type {
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
  SeriesTorrent,
} from "@/types/series";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

interface SeriesWatchViewProps {
  seriesId: string;
}

function readCachedSeries(seriesId: string): SeriesShow | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`arvlflix_series_${seriesId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeriesShow;
    return parsed && String(parsed.id) === String(seriesId) ? parsed : null;
  } catch {
    return null;
  }
}

export default function SeriesWatchView({ seriesId }: SeriesWatchViewProps) {
  const router = useRouter();
  const { myList } = useMyList();

  const [show, setShow] = useState<SeriesShow | null>(() =>
    readCachedSeries(seriesId)
  );
  const [episodes, setEpisodes] = useState<SeriesEpisode[]>([]);
  const [seasons, setSeasons] = useState<number[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [selectedEpisode, setSelectedEpisode] = useState<SeriesEpisode | null>(
    null
  );
  const [selectedTorrent, setSelectedTorrent] = useState<SeriesTorrent | null>(
    null
  );

  const [loading, setLoading] = useState<boolean>(() => !readCachedSeries(seriesId));
  const [error, setError] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [sourcesLoading, setSourcesLoading] = useState(false);
  const sourcesTriedRef = useRef<Set<string>>(new Set());

  // Streaming state
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [infoHash, setInfoHash] = useState<string | null>(null);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [focusMode, setFocusMode] = useState(false);
  const [copied, setCopied] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    const hasCached = Boolean(readCachedSeries(seriesId));

    const loadSeries = async () => {
      try {
        const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}`);
        const data = (await res.json()) as SeriesDetailResponse & {
          error?: string;
        };

        if (!active) return;

        if (!res.ok || !data?.show) {
          if (!hasCached) {
            setError(data?.error || "Could not load series details.");
          }
          setDetailsError(data?.error || "Could not load episodes.");
          return;
        }

        setShow(data.show);
        const eps = Array.isArray(data.episodes) ? data.episodes : [];
        const seas = Array.isArray(data.seasons) ? data.seasons : [];
        setEpisodes(eps);
        setSeasons(seas);

        // Default to the first episode that has a playable torrent, or episode 1
        const firstPlayable = eps.find((e) => e.torrents.length > 0) ?? eps[0] ?? null;
        if (firstPlayable) {
          setSelectedSeason(firstPlayable.season);
          setSelectedEpisode(firstPlayable);
          setSelectedTorrent(firstPlayable.torrents[0] ?? null);
        } else if (seas.length > 0) {
          setSelectedSeason(seas[0]);
        }
      } catch {
        if (active) setDetailsError("Network error while loading episodes.");
        if (active && !hasCached) {
          setError("Network error while loading series details.");
        }
      } finally {
        if (active) {
          setLoading(false);
          setDetailsLoading(false);
        }
      }
    };

    loadSeries();
    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, [seriesId]);

  // Torrent sources are looked up per-episode when none came with the details.
  useEffect(() => {
    if (!selectedEpisode || selectedEpisode.torrents.length > 0 || !show?.imdb_id) return;
    const key = `${selectedEpisode.season}:${selectedEpisode.number}`;
    if (sourcesTriedRef.current.has(key)) return;
    sourcesTriedRef.current.add(key);

    let active = true;
    const imdb = show.imdb_id;
    const { season, number } = selectedEpisode;
    setSourcesLoading(true);
    fetch(
      `/api/series/${encodeURIComponent(seriesId)}/torrents?imdb=${encodeURIComponent(imdb)}&season=${season}&episode=${number}`
    )
      .then((r) => r.json())
      .then((data: { torrents?: SeriesTorrent[] }) => {
        if (!active) return;
        const found = Array.isArray(data.torrents) ? data.torrents : [];
        if (found.length === 0) return;
        setEpisodes((prev) =>
          prev.map((e) =>
            e.season === season && e.number === number ? { ...e, torrents: found } : e
          )
        );
        setSelectedEpisode((cur) =>
          cur && cur.season === season && cur.number === number
            ? { ...cur, torrents: found }
            : cur
        );
        setSelectedTorrent((cur) => cur ?? found[0]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSourcesLoading(false);
      });
    return () => {
      active = false;
      setSourcesLoading(false);
      sourcesTriedRef.current.delete(key);
    };
  }, [selectedEpisode, show?.imdb_id, seriesId]);

  // Poll live download speed & peer count while streaming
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
        // Ignore transient polling errors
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
      if (e.key === "Escape") setFocusMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const seasonEpisodes = useMemo(
    () => episodes.filter((ep) => ep.season === selectedSeason),
    [episodes, selectedSeason]
  );

  const startEpisodeStream = useCallback(
    async (episode: SeriesEpisode, preferredTorrent?: SeriesTorrent) => {
      const torrent = preferredTorrent ?? episode.torrents[0] ?? null;
      if (!torrent) {
        setStreamError(
          `No torrent source is currently available for S${String(episode.season).padStart(2, "0")}E${String(episode.number).padStart(2, "0")}.`
        );
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setSelectedEpisode(episode);
      setSelectedTorrent(torrent);
      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setStreamError(null);
      setStreamLoading(true);

      try {
        const res = await fetch(`${BACKEND_URL}/api/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ magnetLink: torrent.magnet_url }),
          signal: controller.signal,
        });

        const data = await res.json();

        if (!res.ok || !data?.streamUrl) {
          setStreamError(data?.error || "Failed to start episode stream.");
          return;
        }

        setStreamUrl(data.streamUrl);
        setVideoBuffering(true);
        setInfoHash(data.infoHash ?? null);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStreamError(
          "Could not connect to streaming backend. Make sure the backend server is running on port 3001."
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamLoading(false);
        }
      }
    },
    []
  );

  const handleSelectEpisode = (ep: SeriesEpisode) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSelectedEpisode(ep);
    setSelectedTorrent(ep.torrents[0] ?? null);
    setStreamUrl(null);
    setInfoHash(null);
    setStreamStats(null);
    setStreamError(null);
    setStreamLoading(false);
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
      // ignore clipboard errors
    }
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies" || tab === "series" || tab === "anime")
      router.push(`/${tab}`);
    else router.push(`/?tab=${tab}`);
  };

  const backdropUrl =
    selectedEpisode?.image || show?.backdrop || show?.poster || "";
  const ratingPct = show?.rating
    ? Math.min(100, Math.max(0, (show.rating / 10) * 100))
    : 0;
  const progressPct = streamStats
    ? Math.min(100, Math.max(0, streamStats.progress * 100))
    : 0;
  const epCode = selectedEpisode
    ? `S${String(selectedEpisode.season).padStart(2, "0")}E${String(selectedEpisode.number).padStart(2, "0")}`
    : "";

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
          activeTab="series"
          myListCount={myList.length}
          onSelectTab={handleSelectNavTab}
          onSearchIconClick={() => router.push("/?focusSearch=1")}
        />
      </div>

      <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        {loading && !show ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="aspect-video w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
              <div className="h-44 w-full rounded-2xl arvl-shimmer border border-white/[0.06]" />
            </div>
            <div className="lg:col-span-4 xl:col-span-3 space-y-4">
              <div className="h-5 w-48 rounded arvl-shimmer" />
              <div className="h-[520px] w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
            </div>
          </div>
        ) : error || !show ? (
          <div className="max-w-xl mx-auto mt-12 rounded-2xl bg-[#101424] border border-white/[0.08] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Series unavailable</h1>
            <p className="mt-2 text-sm text-slate-400">
              {error || "We couldn't find that series right now."}
            </p>
            <Link
              href="/?tab=series"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-sm font-semibold text-white transition"
            >
              ← Back to Series
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Player Stage + Utility Bar + Season/Episode Selector */}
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
                        label={`Buffering ${epCode}...`}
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
                        alt={show.name}
                        className="absolute inset-0 h-full w-full object-cover object-center"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />

                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                      {(detailsLoading && !selectedEpisode) || (sourcesLoading && !selectedTorrent) ? (
                        <StreamLoader
                          label={sourcesLoading ? `Finding sources for ${epCode}...` : "Loading episodes..."}
                          sublabel="Please wait a moment"
                        />
                      ) : detailsError && !selectedEpisode ? (
                        <div className="rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{detailsError}</p>
                          <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="mt-3 px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      ) : streamLoading ? (
                        <StreamLoader
                          label={`Connecting to peers & preparing ${epCode}...`}
                          sublabel={
                            selectedTorrent
                              ? [
                                  selectedTorrent.quality,
                                  selectedTorrent.size_bytes
                                    ? formatBytes(selectedTorrent.size_bytes)
                                    : null,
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
                          {selectedEpisode && selectedTorrent && (
                            <button
                              type="button"
                              onClick={() =>
                                startEpisodeStream(selectedEpisode, selectedTorrent)
                              }
                              className="px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                            >
                              Try Again
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            selectedEpisode &&
                            startEpisodeStream(
                              selectedEpisode,
                              selectedTorrent ?? undefined
                            )
                          }
                          disabled={!selectedEpisode || !selectedTorrent}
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
                              ? `PLAY ${epCode}`
                              : selectedEpisode
                                ? "NO TORRENT FOR THIS EPISODE"
                                : "SELECT AN EPISODE"}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Bottom overlay */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 py-4">
                      <div className="min-w-0">
                        <h1 className="text-base sm:text-lg font-bold text-white drop-shadow line-clamp-1">
                          {show.name}
                          {selectedEpisode
                            ? ` — ${epCode}: ${selectedEpisode.name}`
                            : ""}
                        </h1>
                      </div>
                      {selectedTorrent && (
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300">
                          <span>★</span>
                          <span>{selectedTorrent.quality}</span>
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Live torrent buffer bar */}
              {streamUrl && streamStats && (
                <div className="mt-3 rounded-xl bg-[#101424]/90 border border-white/[0.08] px-4 py-2.5 space-y-1.5">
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

              {/* Control & Quality Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101424]/85 border border-white/[0.08] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setFocusMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    focusMode
                      ? "bg-[#2F6BFF] text-white"
                      : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                  <span>{focusMode ? "Exit Focus" : "Focus"}</span>
                </button>

                {selectedEpisode && selectedEpisode.torrents.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">
                      Sources:
                    </span>
                    {selectedEpisode.torrents.slice(0, 5).map((t, i) => {
                      const isSelected = selectedTorrent?.hash === t.hash;
                      return (
                        <button
                          key={`${t.hash}-${i}`}
                          type="button"
                          disabled={streamLoading}
                          title={`${t.title} · ${t.seeds} seeds`}
                          onClick={() => {
                            setSelectedTorrent(t);
                            if (streamUrl) {
                              startEpisodeStream(selectedEpisode, t);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                            isSelected
                              ? "bg-[#2F6BFF] text-white"
                              : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                          }`}
                        >
                          {t.quality}
                          {t.size_bytes ? (
                            <span className="ml-1 opacity-70 font-normal">
                              {formatBytes(t.size_bytes)}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Seasons & Episodes Picker */}
              {seasons.length > 0 && (
                <section className="mt-6 rounded-2xl bg-[#101424]/90 border border-white/[0.08] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      Episodes
                    </h2>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {seasons.map((s) => {
                        const active = s === selectedSeason;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSelectedSeason(s)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                              active
                                ? "bg-[#2F6BFF] text-white shadow-[0_0_14px_rgba(47,107,255,0.4)]"
                                : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                            }`}
                          >
                            Season {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {seasonEpisodes.map((ep) => {
                      const isCurrent = selectedEpisode?.id === ep.id;
                      const playable = ep.torrents.length > 0;
                      return (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => handleSelectEpisode(ep)}
                          className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                            isCurrent
                              ? "bg-[#2F6BFF]/20 border-[#2F6BFF]/70 text-white"
                              : "bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.07] text-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#9AB5FF]">
                              E{String(ep.number).padStart(2, "0")}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                playable
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  : "bg-white/[0.05] text-slate-500"
                              }`}
                            >
                              {playable
                                ? `${ep.torrents[0].quality} · ${ep.torrents[0].seeds} seeds`
                                : "No stream"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm font-semibold line-clamp-1">
                            {ep.name}
                          </p>
                          {ep.airdate && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {ep.airdate}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* RIGHT: Series Info Sidebar + Share Card */}
            <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
              <div className="relative rounded-2xl bg-[#111524] border border-white/[0.08] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
                {show.poster && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden opacity-25"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={show.poster}
                      alt=""
                      className="h-full w-full object-cover blur-xl scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#111524]" />
                  </div>
                )}

                <div className="relative p-5 space-y-5">
                  <div className="flex gap-4">
                    <div className="shrink-0 w-24 sm:w-[104px] aspect-[2/3] rounded-xl overflow-hidden bg-[#181E34] border border-white/10 shadow-lg">
                      {show.poster && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={show.poster}
                          alt={show.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-extrabold text-white leading-snug line-clamp-2">
                        {show.name}
                      </h2>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {show.rating > 0 && (
                          <span className="inline-flex items-center rounded overflow-hidden border border-amber-400/40 font-bold">
                            <span className="bg-amber-400 text-black px-1.5 py-0.5 leading-none">
                              Rating
                            </span>
                            <span className="bg-black/60 text-amber-300 px-1.5 py-0.5 leading-none">
                              {show.rating.toFixed(1)}
                            </span>
                          </span>
                        )}

                        {show.year > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                            {show.year}
                          </span>
                        )}

                        {show.runtime ? (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                            {show.runtime} min
                          </span>
                        ) : null}

                        {show.status && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                            {show.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] leading-relaxed text-slate-300/90 line-clamp-6">
                    {show.summary}
                  </p>

                  <dl className="space-y-2.5 border-t border-white/[0.07] pt-4 text-xs">
                    {show.genres.length > 0 && (
                      <div className="grid grid-cols-[76px_1fr] items-start gap-2">
                        <dt className="text-slate-500 pt-0.5">Genres</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          {show.genres.map((g) => (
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

                    {show.language && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Language</dt>
                        <dd className="text-slate-200 font-medium">
                          {show.language}
                        </dd>
                      </div>
                    )}

                    {show.network && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Network</dt>
                        <dd className="text-slate-200 font-medium">
                          {show.network}
                        </dd>
                      </div>
                    )}

                    {show.cast && show.cast.length > 0 && (
                      <div className="grid grid-cols-[76px_1fr] gap-2">
                        <dt className="text-slate-500">Cast</dt>
                        <dd className="text-slate-200 font-medium leading-relaxed">
                          {show.cast
                            .slice(0, 5)
                            .map((c) => c.name)
                            .join(", ")}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {show.rating > 0 && (
                    <div className="border-t border-white/[0.07] pt-4 flex items-center gap-3">
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-amber-400 text-sm">★</span>
                        <span className="text-sm font-bold text-white">
                          {show.rating.toFixed(1)}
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
                  Share this series and let others know!
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span>{copied ? "Link Copied!" : "Copy Link"}</span>
                  </button>

                  {show.imdb_id && (
                    <a
                      href={`https://www.imdb.com/title/${show.imdb_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-xs font-semibold text-amber-300 transition"
                    >
                      <span>IMDb Page</span>
                    </a>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
