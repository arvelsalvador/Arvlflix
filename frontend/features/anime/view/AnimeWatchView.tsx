"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import StreamLoader from "@/components/StreamLoader";
import TrailerButton from "@/components/TrailerButton";
import RelatedTitles from "@/components/RelatedTitles";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import EmbedServerHint from "@/components/EmbedServerHint";
import WatchHelpButton from "@/components/WatchHelpButton";
import WatchTutorialButton from "@/components/WatchTutorialButton";
import DownloadPromptModal, {
  type DownloadableOption,
} from "@/components/DownloadPromptModal";
import { useMyList } from "@/lib/myList";
import { upsertContinueWatching } from "@/lib/continueWatching";
import {
  createAnimeContinueWatchingEntry,
  selectAnimeEpisodeForResume,
} from "@/lib/continueWatchingRoutes";
import {
  useEmbedAvailability,
  type SourceAvailability,
} from "@/lib/useEmbedAvailability";
import { useEmbedReloadResume } from "@/lib/useEmbedReloadResume";
import { useEmbedAutoNext } from "@/lib/useEmbedAutoNext";
import type {
  AnimeDetailResponse,
  AnimeEpisode,
  AnimeSeasonOption,
  AnimeShow,
  AnimeTorrent,
} from "@/types/anime";

const AUTOPLAY_STORAGE_KEY = "arvlflix_anime_autoplay";
const AUTONEXT_STORAGE_KEY = "arvlflix_anime_autonext";
const ANIME_AUDIO_PREF_KEY = "arvlflix_anime_audio_pref";
const ANIME_PREF_SERVER_KEY = "arvlflix_anime_pref_server";
const SUB_ANIME_EMBED_SERVER_COUNT = 8;
const ANIME_EMBED_SERVERS = [
  // Ad-free / clean Sub & multi-audio anime players, best to last
  "MegaPlay Sub",
  "VidPlus Sub",
  "BingeAPI",
  "JustPlay Sub",
  "CineSrc",
  "VidPro",
  "EmbedWave",
  "VidNest",
  // Ad-free Dub anime players
  "MegaPlay Dub",
  "VidPlus Dub",
  "JustPlay Dub",
] as const;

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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeEpisode = searchParams.get("episode");
  const { myList } = useMyList();

  const [anime, setAnime] = useState<AnimeShow | null>(() =>
    readCachedAnime(animeId)
  );
  const [episodes, setEpisodes] = useState<AnimeEpisode[]>([]);
  const [seasons, setSeasons] = useState<AnimeSeasonOption[]>([]);
  const [allTorrents, setAllTorrents] = useState<AnimeTorrent[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<AnimeEpisode | null>(
    null
  );

  const [loading, setLoading] = useState<boolean>(
    () => !readCachedAnime(animeId)
  );
  const [error, setError] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  // Streaming state
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServerOverride, setSelectedServerOverride] = useState<
    number | null
  >(null);
  const [runtimeDeadServers, setRuntimeDeadServers] = useState<number[]>([]);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState(
    "Finding fastest available server..."
  );
  const [streamError, setStreamError] = useState<string | null>(null);

  const [focusMode, setFocusMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(AUTOPLAY_STORAGE_KEY) === "true";
  });
  const [autoNext, setAutoNext] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem(AUTONEXT_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  });
  const [copied, setCopied] = useState(false);

  const embedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoPlayedEpRef = useRef<string | null>(null);

  const { reloadNonce, resumeLabel, handleReload } = useEmbedReloadResume({
    mediaKey: `anime:${animeId}:e${selectedEpisode?.number ?? 0}`,
    embedUrl,
    iframeRef: embedIframeRef,
  });

  const saveContinueWatching = useCallback(
    (currentTime: number, duration: number) => {
      if (!anime) return;
      upsertContinueWatching(
        createAnimeContinueWatchingEntry(
          anime,
          selectedEpisode,
          currentTime,
          duration
        )
      );
    },
    [anime, selectedEpisode]
  );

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
        const seas = Array.isArray(data.seasons) ? data.seasons : [];
        setEpisodes(eps);
        setAllTorrents(torrents);
        setSeasons(seas);

        const selectedResumeEpisode = selectAnimeEpisodeForResume(
          eps,
          resumeEpisode
        );
        setSelectedEpisode(selectedResumeEpisode);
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
    };
  }, [animeId, resumeEpisode]);

  useEffect(() => {
    if (!embedUrl || !anime) return;

    const saveEmbedProgress = () => saveContinueWatching(0, 0);
    saveEmbedProgress();

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") saveEmbedProgress();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      saveEmbedProgress();
    };
  }, [anime, embedUrl, saveContinueWatching]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startEmbed = useCallback(
    async (episode: AnimeEpisode | null, serverIndex?: number) => {
      if (!anime?.id) {
        setStreamError(
          "Embed playback is unavailable for this anime."
        );
        return;
      }

      setEmbedUrl(null);
      setStreamError(null);
      setStreamLoading(true);

      const epNum =
        anime.type?.toLowerCase() === "movie" ? 1 : (episode?.number ?? 1);

      let initialIdx = serverIndex;
      if (typeof initialIdx !== "number") {
        try {
          const savedIdxRaw = window.localStorage.getItem(ANIME_PREF_SERVER_KEY);
          const savedAudio = window.localStorage.getItem(ANIME_AUDIO_PREF_KEY);
          const parsedIdx = savedIdxRaw !== null ? Number(savedIdxRaw) : NaN;
          if (
            Number.isInteger(parsedIdx) &&
            parsedIdx >= 0 &&
            parsedIdx < ANIME_EMBED_SERVERS.length
          ) {
            initialIdx = parsedIdx;
          } else if (savedAudio === "dub") {
            initialIdx = SUB_ANIME_EMBED_SERVER_COUNT;
          }
        } catch {
          // ignore storage errors
        }
      }

      // Build ordered candidate list: requested/saved server first, then remaining servers in same Sub/Dub group, then rest
      const preferDub =
        typeof initialIdx === "number"
          ? initialIdx >= SUB_ANIME_EMBED_SERVER_COUNT
          : false;
      const orderedIndices: number[] = [];
      if (typeof initialIdx === "number") orderedIndices.push(initialIdx);
      for (let i = 0; i < ANIME_EMBED_SERVERS.length; i++) {
        const isDub = i >= SUB_ANIME_EMBED_SERVER_COUNT;
        if (isDub === preferDub && !orderedIndices.includes(i)) {
          orderedIndices.push(i);
        }
      }
      for (let i = 0; i < ANIME_EMBED_SERVERS.length; i++) {
        if (!orderedIndices.includes(i)) orderedIndices.push(i);
      }

      const tryList =
        typeof serverIndex === "number"
          ? orderedIndices
          : typeof initialIdx === "number"
            ? orderedIndices
            : [undefined, ...orderedIndices];

      try {
        let lastError = "Embed server failed. Please try another server.";
        for (const candidateIdx of tryList) {
          setStreamStatusText(
            typeof candidateIdx === "number"
              ? `Connecting to ${ANIME_EMBED_SERVERS[candidateIdx] || "server"}...`
              : "Finding fastest available server..."
          );

          const params = new URLSearchParams({
            id: String(anime.id),
            type: "anime",
            episode: String(epNum),
          });
          if (typeof candidateIdx === "number") {
            params.set("server", String(candidateIdx));
          }

          const res = await fetch(`/api/universal?${params.toString()}`);
          const data = (await res.json()) as {
            success?: boolean;
            url?: string;
            serverIndex?: number;
            deadServer?: boolean;
            error?: string;
          };

          if (res.ok && data?.success && data?.url) {
            const resolvedIdx =
              typeof data.serverIndex === "number" ? data.serverIndex : candidateIdx;
            if (typeof resolvedIdx === "number") {
              setSelectedServerOverride(resolvedIdx);
              try {
                window.localStorage.setItem(ANIME_PREF_SERVER_KEY, String(resolvedIdx));
                window.localStorage.setItem(
                  ANIME_AUDIO_PREF_KEY,
                  resolvedIdx >= SUB_ANIME_EMBED_SERVER_COUNT ? "dub" : "sub"
                );
              } catch {
                // ignore storage errors
              }
            }
            setEmbedUrl(data.url);
            return;
          }

          if (data?.deadServer && typeof candidateIdx === "number") {
            setRuntimeDeadServers((prev) =>
              prev.includes(candidateIdx) ? prev : [...prev, candidateIdx]
            );
          }
          if (data?.error) lastError = data.error;
        }

        setStreamError(lastError);
      } catch {
        setStreamError("Network error while fetching embed server.");
      } finally {
        setStreamLoading(false);
        setStreamStatusText("Finding fastest available server...");
      }
    },
    [anime]
  );

  const handleSelectEpisode = (ep: AnimeEpisode) => {
    setSelectedEpisode(ep);
    setSelectedServerOverride(null);
    setEmbedUrl(null);
    setStreamError(null);
    setStreamLoading(false);
  };

  const handleCancelStream = () => {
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
    else if (tab === "movies" || tab === "series" || tab === "anime" || tab === "sports")
      router.push(`/${tab}`);
    else router.push(`/?tab=${tab}`);
  };

  const ratingPct = anime?.rating
    ? Math.min(100, Math.max(0, (anime.rating / 10) * 100))
    : 0;
  const backdropUrl = anime?.backdrop || anime?.poster || "";
  const activeTorrents = useMemo(
    () =>
      selectedEpisode?.torrents.length
        ? selectedEpisode.torrents
        : allTorrents,
    [selectedEpisode, allTorrents]
  );

  const embedEpisode =
    anime?.type?.toLowerCase() === "movie"
      ? 1
      : selectedEpisode?.number ?? null;
  const embed = useEmbedAvailability({
    id: anime?.id ? String(anime.id) : null,
    type: "anime",
    episode: embedEpisode,
    detailsLoading,
  });

  const embedAvailability: SourceAvailability = embed.availability;

  const hasAnyAvailableSource = embedAvailability === "available";
  const isCheckingSources = embedAvailability === "loading";
  const isEpisodeUnavailable = embedAvailability === "unavailable";

  const selectedServer = selectedServerOverride ?? embed.defaultServerIndex;
  const deadServerIndices = useMemo(
    () => Array.from(new Set([...embed.deadServerIndices, ...runtimeDeadServers])),
    [embed.deadServerIndices, runtimeDeadServers]
  );

  const downloadOptions = useMemo<DownloadableOption[]>(() => {
    if (!activeTorrents.length) return [];
    return activeTorrents
      .filter((t) => Boolean(t.magnet_url || t.torrent_url))
      .map((t) => ({
        key: `${t.infoHash || t.id}-${t.quality || ""}`,
        quality: t.quality || "HD",
        size: t.size || undefined,
        seeds: t.seeds,
        title: t.title,
        directUrl:
          t.torrent_url && /^https?:\/\//i.test(t.torrent_url)
            ? t.torrent_url
            : undefined,
        magnetUrl: t.magnet_url || undefined,
      }));
  }, [activeTorrents]);
  const epLabel = selectedEpisode
    ? anime?.type?.toLowerCase() === "movie"
      ? "MOVIE"
      : `EP ${selectedEpisode.number}`
    : "ANIME";

  const handleToggleAutoPlay = () => {
    const next = !autoPlay;
    setAutoPlay(next);
    try {
      window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleAutoNext = () => {
    const next = !autoNext;
    setAutoNext(next);
    try {
      window.localStorage.setItem(AUTONEXT_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const nextEpisode = useMemo<AnimeEpisode | null>(() => {
    if (
      !selectedEpisode ||
      episodes.length === 0 ||
      anime?.type?.toLowerCase() === "movie"
    ) {
      return null;
    }
    const idx = episodes.findIndex((ep) => ep.number === selectedEpisode.number);
    return idx >= 0 && idx + 1 < episodes.length ? episodes[idx + 1] : null;
  }, [episodes, selectedEpisode, anime?.type]);

  const handlePlayNextEpisode = useCallback(() => {
    if (!nextEpisode) return;
    setSelectedEpisode(nextEpisode);
    setStreamError(null);
    void startEmbed(nextEpisode, selectedServer);
  }, [nextEpisode, selectedServer, startEmbed]);

  const {
    secondsLeft: autoNextSeconds,
    cancelCountdown: cancelAutoNext,
    triggerNow: playNextNow,
  } = useEmbedAutoNext({
    enabled: autoNext,
    active: Boolean(embedUrl),
    hasNext: Boolean(nextEpisode),
    resetKey: `${anime?.id ?? ""}:${selectedEpisode?.number ?? 0}:${embedUrl ?? ""}`,
    onAdvance: handlePlayNextEpisode,
  });

  useEffect(() => {
    if (
      !autoPlay ||
      !anime ||
      embedUrl ||
      streamLoading ||
      streamError ||
      isEpisodeUnavailable ||
      isCheckingSources
    ) {
      return;
    }

    const epKey = `${anime.id}:${selectedEpisode?.number ?? "movie"}`;
    if (autoPlayedEpRef.current === epKey) return;

    if (embedAvailability === "available") {
      autoPlayedEpRef.current = epKey;
      const timer = window.setTimeout(() => {
        void startEmbed(selectedEpisode);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [
    autoPlay,
    anime,
    selectedEpisode,
    embedAvailability,
    isEpisodeUnavailable,
    isCheckingSources,
    embedUrl,
    streamLoading,
    streamError,
    startEmbed,
  ]);

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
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

      <main className="animate-arvl-page-in relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-12 sm:pb-16">
        {/* Back / Return + Help row */}
        <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push("/anime");
              }
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs sm:text-sm font-semibold text-slate-200 hover:text-white backdrop-blur-md transition cursor-pointer"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <WatchTutorialButton
              variant="anime"
              className="rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
            <WatchHelpButton
              variant="anime"
              className="rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
          </div>
        </div>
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
          <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Player Stage + Utility Bar + Episodes */}
            <div
              className={`lg:col-span-8 xl:col-span-9 flex flex-col ${
                focusMode ? "relative z-50" : ""
              }`}
            >
              {/* 16:9 Player Frame */}
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
                {embedUrl ? (
                  <>
                    <iframe
                      ref={embedIframeRef}
                      key={`${embedUrl}::${reloadNonce}`}
                      src={embedUrl}
                      title={anime.title}
                      className="absolute top-0 left-0 h-full w-full border-0 bg-black"
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      scrolling="no"
                    />
                    <EmbedServerHint
                      servers={ANIME_EMBED_SERVERS}
                      selectedServer={selectedServer}
                      deadServerIndices={deadServerIndices}
                      disabled={streamLoading}
                      onReload={handleReload}
                      resumeLabel={resumeLabel}
                      onSelectServer={(index) => {
                        setSelectedServerOverride(index);
                        void startEmbed(selectedEpisode, index);
                      }}
                    />
                    {autoNextSeconds !== null && nextEpisode && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute bottom-3 right-3 z-30 flex items-center gap-3 rounded-xl border border-[#4F8BFF]/40 bg-[#0B1226]/95 px-3.5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.8)] backdrop-blur-md"
                      >
                        <div className="min-w-0 text-left">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8AB4FF]">
                            Up Next in {autoNextSeconds}s
                          </p>
                          <p className="truncate text-xs font-semibold text-white max-w-[180px]">
                            Ep {nextEpisode.number}: {nextEpisode.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={playNextNow}
                            className="rounded-lg bg-[#2F6BFF] hover:bg-[#3B7BFF] px-2.5 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                          >
                            Play Now
                          </button>
                          <button
                            type="button"
                            onClick={cancelAutoNext}
                            className="rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-2 py-1 text-[11px] font-medium text-slate-300 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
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
                      {detailsLoading && !selectedEpisode ? (
                        <StreamLoader
                          label="Loading episodes..."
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
                          onCancel={handleCancelStream}
                        />
                      ) : streamError ? (
                        <div className="flex flex-col items-center gap-3 rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{streamError}</p>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => void startEmbed(selectedEpisode)}
                              className="px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                            >
                              Try Again
                            </button>
                          </div>
                        </div>
                      ) : isEpisodeUnavailable ? (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex flex-col items-center gap-3 rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/30 px-6 py-5 max-w-md shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
                        >
                          <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-red-500/15 border border-red-400/35 text-red-400 flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.22)]">
                            <svg
                              className="h-7 w-7 sm:h-8 sm:w-8"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <circle cx="12" cy="12" r="10" />
                              <path d="m4.9 4.9 14.2 14.2" />
                            </svg>
                          </span>
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-400/30 text-[10px] font-bold tracking-[0.18em] uppercase text-red-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                              Not Available
                            </span>
                            <p className="text-sm sm:text-base font-bold text-white pt-1">
                              This anime is not available
                            </p>
                            <p className="text-xs leading-relaxed text-slate-300/90">
                              No embed streams are available for{" "}
                              {epLabel} across all servers right now.
                            </p>
                          </div>
                        </div>
                      ) : isCheckingSources ? (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex flex-col items-center gap-3 select-none"
                        >
                          <span className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-[0_0_35px_rgba(47,107,255,0.35)]">
                            <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-full border-[3px] border-[#60A5FA] border-t-transparent animate-spin" />
                          </span>
                          <span className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                            CHECKING SOURCES...
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-tv-primary-play=""
                          onClick={() => void startEmbed(selectedEpisode)}
                          disabled={!hasAnyAvailableSource}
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
                            {`PLAY ${epLabel}`}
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
                      {isEpisodeUnavailable ? (
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/80 backdrop-blur-md border border-red-400/35 text-xs font-semibold text-red-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                          <span>Not Available</span>
                        </span>
                      ) : null}
                    </div>
                  </>
                )}
              </div>

              {/* Utility & Server Bar */}
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#101424]/85 border border-white/[0.08] px-4 py-3">
                <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Focus Mode */}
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

                    {/* Auto Play Toggle */}
                    <button
                      type="button"
                      onClick={handleToggleAutoPlay}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        autoPlay
                          ? "bg-white/[0.12] text-white"
                          : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
                      }`}
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="m10 8 6 4-6 4V8Z" fill="currentColor" />
                      </svg>
                      <span>Auto Play: {autoPlay ? "On" : "Off"}</span>
                    </button>

                    {/* Auto Next Toggle */}
                    {anime.type.toLowerCase() !== "movie" && (
                      <button
                        type="button"
                        onClick={handleToggleAutoNext}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                          autoNext
                            ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/25"
                            : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="5 4 15 12 5 20 5 4" fill="currentColor" />
                          <line x1="19" y1="5" x2="19" y2="19" />
                        </svg>
                        <span>Auto Next: {autoNext ? "On" : "Off"}</span>
                      </button>
                    )}

                    {/* Quick Next Episode button */}
                    {nextEpisode && (
                      <button
                        type="button"
                        disabled={streamLoading}
                        onClick={handlePlayNextEpisode}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2F6BFF]/15 text-[#9AB8FF] border border-[#4F8BFF]/30 hover:bg-[#2F6BFF]/25 hover:text-white transition cursor-pointer disabled:opacity-50"
                      >
                        <span>Next: Ep {nextEpisode.number}</span>
                        <span aria-hidden="true">&rarr;</span>
                      </button>
                    )}
                  </div>

                  {/* Unavailability Notice or Embed Server Picker */}
                  {isEpisodeUnavailable ? (
                    <div className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 w-fit">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                      <span>
                        This anime is not available on any server right now.
                      </span>
                    </div>
                  ) : isCheckingSources ? (
                    <div className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-400">
                      <span className="h-3 w-3 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                      <span>Checking embed servers...</span>
                    </div>
                  ) : embedAvailability === "available" ? (
                    <div
                      id="embed-server-picker"
                      className="flex flex-col gap-2"
                    >
                      {(() => {
                        const deadSet = new Set(deadServerIndices);
                        const visible = ANIME_EMBED_SERVERS.map((serverName, index) => ({
                          serverName,
                          index,
                        })).filter(({ index }) => !deadSet.has(index));
                        const list =
                          visible.length > 0
                            ? visible
                            : ANIME_EMBED_SERVERS.map((serverName, index) => ({
                                serverName,
                                index,
                              }));
                        const subServers = list.filter(
                          ({ index }) => index < SUB_ANIME_EMBED_SERVER_COUNT
                        );
                        const dubServers = list.filter(
                          ({ index }) => index >= SUB_ANIME_EMBED_SERVER_COUNT
                        );

                        const renderButton = (
                          serverName: string,
                          index: number
                        ) => {
                          const isSelected = selectedServer === index;
                          return (
                            <button
                              key={serverName}
                              type="button"
                              disabled={streamLoading}
                              onClick={() => {
                                setSelectedServerOverride(index);
                                void startEmbed(selectedEpisode, index);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                isSelected
                                  ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                                  : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                              }`}
                            >
                              {serverName}
                            </button>
                          );
                        };

                        return (
                          <>
                            {subServers.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  title="Subtitled anime servers"
                                  className="text-[11px] text-emerald-400/90 font-medium mr-0.5 shrink-0"
                                >
                                  Sub:
                                </span>
                                {subServers.map(({ serverName, index }) =>
                                  renderButton(serverName, index)
                                )}
                              </div>
                            )}
                            {dubServers.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  title="English dubbed anime servers"
                                  className="text-[11px] text-sky-400/90 font-medium mr-0.5 shrink-0"
                                >
                                  Dub:
                                </span>
                                {dubServers.map(({ serverName, index }) =>
                                  renderButton(serverName, index)
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : null}
                </div>

                {/* Watch Trailer button — anchored at the very end of the bar */}
                <TrailerButton
                  youtubeId={anime.trailer_youtube_id}
                  title={anime.title}
                />
              </div>

              {/* Seasons & Episodes Selector */}
              {episodes.length > 0 && anime.type.toLowerCase() !== "movie" && (
                <section className="mt-6 rounded-2xl bg-[#111524] border border-white/[0.08] p-4 sm:p-5">
                  {/* Clear Season Selection Header */}
                  {(() => {
                    const effectiveSeasons: AnimeSeasonOption[] =
                      seasons.length > 0
                        ? seasons
                        : [
                            {
                              id: anime.id,
                              seasonNumber: 1,
                              title: anime.title,
                              episodesCount: episodes.length,
                              year: anime.year,
                              isCurrent: true,
                            },
                          ];
                    const currentSeason =
                      effectiveSeasons.find((s) => s.isCurrent) ?? effectiveSeasons[0];

                    return (
                      <div className="flex flex-col gap-3 pb-4 mb-4 border-b border-white/[0.08]">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#2F6BFF]/15 border border-[#4F8BFF]/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9AB8FF]">
                              Seasons
                            </span>
                            <h2 className="text-base sm:text-lg font-bold text-white truncate">
                              Season {currentSeason.seasonNumber}
                            </h2>
                            <span className="shrink-0 text-xs text-slate-400">
                              · {episodes.length}{" "}
                              {episodes.length === 1 ? "Episode" : "Episodes"}
                            </span>
                          </div>
                        </div>

                        <div
                          role="tablist"
                          aria-label="Select anime season"
                          className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5"
                        >
                          {effectiveSeasons.map((s) => {
                            const active = s.id === currentSeason.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                title={s.title}
                                onClick={() => {
                                  if (!active) router.push(`/anime/${s.id}`);
                                }}
                                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                  active
                                    ? "bg-[#2F6BFF] border-[#5B8EFF] text-white shadow-[0_0_16px_rgba(47,107,255,0.4)]"
                                    : "bg-white/[0.04] border-white/[0.08] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                                }`}
                              >
                                <span>Season {s.seasonNumber}</span>
                                {s.episodesCount && (
                                  <span
                                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                                      active
                                        ? "bg-white/20 text-white"
                                        : "bg-white/[0.08] text-slate-400"
                                    }`}
                                  >
                                    {s.episodesCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Episodes
                    </h3>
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
                                On demand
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
                <div className="relative p-5 sm:p-6 space-y-6">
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

                      <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px]">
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

                  <p className="text-[13px] sm:text-sm leading-6 text-slate-300/90 line-clamp-6">
                    {anime.synopsis}
                  </p>

                  <dl className="space-y-3.5 border-t border-white/[0.07] pt-5 text-xs sm:text-[13px]">
                    {anime.genres.length > 0 && (
                      <div className="grid grid-cols-[84px_1fr] items-start gap-3">
                        <dt className="text-slate-500 pt-0.5">Genres</dt>
                        <dd className="flex flex-wrap gap-2">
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
                      <div className="grid grid-cols-[84px_1fr] gap-3">
                        <dt className="text-slate-500">Studio</dt>
                        <dd className="text-slate-200 font-medium">
                          {anime.studios.join(", ")}
                        </dd>
                      </div>
                    )}
                    {anime.status && (
                      <div className="grid grid-cols-[84px_1fr] gap-3">
                        <dt className="text-slate-500">Status</dt>
                        <dd className="text-slate-200 font-medium">
                          {anime.status}
                        </dd>
                      </div>
                    )}
                    {anime.duration && (
                      <div className="grid grid-cols-[84px_1fr] gap-3">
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

          {/* Related Anime (Most Popular + Latest Releases) */}
          <RelatedTitles
            type="anime"
            currentId={anime.id}
            genres={anime.genres}
          />
          </>
        )}
      </main>

      {/* Top-right download reminder & resolution picker modal */}
      {anime && (
        <DownloadPromptModal
          title={
            selectedEpisode && anime.type.toLowerCase() !== "movie"
              ? `${anime.title} · ${epLabel}`
              : anime.title
          }
          mediaLabel={anime.type.toLowerCase() === "movie" ? "movie" : "episode"}
          posterUrl={anime.poster}
          options={downloadOptions}
          ready={
            !loading &&
            !detailsLoading &&
            !isCheckingSources &&
            !isEpisodeUnavailable &&
            !streamLoading &&
            !embedUrl
          }
          suppressPrompt={focusMode}
        />
      )}
    </div>
  );
}
