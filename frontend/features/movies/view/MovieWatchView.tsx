"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import ResolutionPickerModal, {
  EMBED_RESOLUTION_OPTIONS,
  buildTorrentResolutionOptions,
  type ResolutionOption,
} from "@/components/ResolutionPickerModal";
import StreamLoader from "@/components/StreamLoader";
import EnhancedVideoPlayer from "@/components/EnhancedVideoPlayer";
import RelatedTitles from "@/components/RelatedTitles";
import SubtitleControls from "@/components/SubtitleControls";
import TrailerButton from "@/components/TrailerButton";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import EmbedShieldNotice, {
  EMBED_SANDBOX,
  usePopupShield,
} from "@/components/EmbedShieldNotice";
import WatchHelpButton from "@/components/WatchHelpButton";
import { useMyList } from "@/lib/myList";
import { upsertContinueWatching } from "@/lib/continueWatching";
import type { SubtitleTrack } from "@/lib/subtitles";
import { useSubtitles } from "@/lib/useSubtitles";
import {
  formatSpeed,
  getDownloadableTorrents,
  getMagnetLink,
  getTorrentDownloadUrl,
  pickBestTorrent,
  rankTorrentsForStreaming,
} from "@/lib/torrent";
import {
  useEmbedAvailability,
  type SourceAvailability,
} from "@/lib/useEmbedAvailability";
import { resolveBackendUrl } from "@/lib/backend";
import { LOW_END_STATS_POLL_MS, useLowEndMode } from "@/lib/lowEndMode";
import type {
  Movie,
  MovieDetailResponse,
  StreamStats,
  Torrent,
} from "@/types/movie";

const AUTOPLAY_STORAGE_KEY = "arvlflix_autoplay";
const PREFERRED_MODE_STORAGE_KEY = "arvlflix_preferred_watch_mode";

const MAIN_EMBED_SERVER_COUNT = 3;

const EMBED_SERVERS = [
  "EmbedWave",
  "BingeAPI",
  "VidCore",
  "CineSrc",
  "VidLink",
  "VidRock",
  "Videasy",
  "VidKing",
  "VidPlus",
  "Embed.su",
  "VidSrc V2",
  "VidSrc V1",
  "VidFast",
  "VidBolt",
  "VidRush",
  "VidMoly",
  "MappleTV",
  "VixSrc",
  "VidSpark",
  "Vidora",
  "Rive",
] as const;

interface MovieWatchViewProps {
  movieId: string;
}

function readCachedMovie(movieId: string): Movie | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`arvlflix_movie_${movieId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Movie;
    return parsed && String(parsed.id) === String(movieId) ? parsed : null;
  } catch {
    return null;
  }
}

function formatUploadDate(raw?: string): string {
  if (!raw) return "";
  const parsed = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return raw.split(" ")[0] || raw;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatLanguage(code?: string): string {
  if (!code) return "";
  const map: Record<string, string> = {
    en: "English",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    hi: "Hindi",
    pt: "Portuguese",
    ru: "Russian",
  };
  const lower = code.toLowerCase();
  return map[lower] || code.toUpperCase();
}

export default function MovieWatchView({ movieId }: MovieWatchViewProps) {
  const router = useRouter();
  const { myList, isInMyList, toggleMyList } = useMyList();
  const { lowEndMode } = useLowEndMode();

  const [movie, setMovie] = useState<Movie | null>(() =>
    readCachedMovie(movieId),
  );
  const [loadingMovie, setLoadingMovie] = useState<boolean>(
    () => !readCachedMovie(movieId),
  );
  const [loadedSourcesMovieId, setLoadedSourcesMovieId] = useState<
    string | null
  >(null);
  const [movieError, setMovieError] = useState<string | null>(null);

  // Player & streaming state
  const [playerMode, setPlayerMode] = useState<"embed" | "torrent">("torrent");
  const { popupShield, togglePopupShield } = usePopupShield();
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServerOverride, setSelectedServerOverride] = useState<
    number | null
  >(null);
  const [selectedTorrent, setSelectedTorrent] = useState<Torrent | null>(() => {
    const cached = readCachedMovie(movieId);
    return cached ? (pickBestTorrent(cached.torrents) ?? null) : null;
  });
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [infoHash, setInfoHash] = useState<string | null>(null);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState(
    "Connecting to peers & preparing stream...",
  );
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  // UI controls
  const [focusMode, setFocusMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(AUTOPLAY_STORAGE_KEY) === "true";
  });
  const [showModeModal, setShowModeModal] = useState(false);
  const [resolutionModalMode, setResolutionModalMode] = useState<
    "torrent" | "embed" | null
  >(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [rememberChoice, setRememberChoice] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(PREFERRED_MODE_STORAGE_KEY);
    return saved === "torrent" || saved === "embed";
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const autoPlayedRef = useRef(false);
  const prefetchedHashRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastEmbedSaveAtRef = useRef(0);

  const {
    allSubtitles,
    selectedSubtitleId,
    activeSubtitleTrack,
    activeVttUrl,
    subtitlesLoadingList,
    subtitleTrackLoading,
    subtitleError,
    subtitleOffset,
    subtitleSize,
    enableActiveTextTrack,
    setTorrentSubtitles,
    handleSelectSubtitle,
    setSubtitleOffset,
    handleChangeSubtitleSize,
    handleUploadSubtitle,
  } = useSubtitles({
    scopeKey: `movie:${movieId}`,
    imdbCode: movie?.imdb_code,
    releaseHint:
      movie?.torrents?.[0]?.title || movie?.torrents?.[0]?.quality || "",
    videoRef,
    streamUrl,
  });

  const downloadableTorrents = useMemo(
    () => getDownloadableTorrents(movie?.torrents),
    [movie?.torrents],
  );

  const loadingSources = loadedSourcesMovieId !== movieId;
  const hasTorrent = Boolean(selectedTorrent);
  const embed = useEmbedAvailability({
    id: movie?.imdb_code,
    type: "movie",
    detailsLoading: loadingSources,
  });

  const torrentAvailability: SourceAvailability = loadingSources
    ? "loading"
    : hasTorrent
      ? "available"
      : "unavailable";

  const embedAvailability: SourceAvailability = embed.availability;
  const selectedServer = selectedServerOverride ?? embed.defaultServerIndex;

  const isCheckingSources =
    torrentAvailability === "loading" || embedAvailability === "loading";
  const isMovieUnavailable =
    torrentAvailability === "unavailable" &&
    embedAvailability === "unavailable";

  const effectivePlayerMode: "embed" | "torrent" =
    playerMode === "embed" &&
    embedAvailability !== "available" &&
    torrentAvailability === "available"
      ? "torrent"
      : playerMode === "torrent" &&
          torrentAvailability !== "available" &&
          embedAvailability === "available"
        ? "embed"
        : playerMode;

  // Fetch full movie details + suggestions
  useEffect(() => {
    let active = true;
    autoPlayedRef.current = false;
    const hasCached = Boolean(readCachedMovie(movieId));

    const loadDetails = async () => {
      try {
        const res = await fetch(`/api/movies/${encodeURIComponent(movieId)}`);
        const data = (await res.json()) as MovieDetailResponse & {
          error?: string;
        };

        if (!active) return;

        if (!res.ok || !data?.movie) {
          if (!hasCached) {
            setMovieError(data?.error || "Could not load movie details.");
          }
          return;
        }

        setMovie(data.movie);
        try {
          window.sessionStorage.setItem(
            `arvlflix_movie_${movieId}`,
            JSON.stringify(data.movie),
          );
        } catch {
          // ignore storage errors
        }
        setSelectedTorrent((prev) => {
          if (prev && data.movie.torrents?.some((t) => t.hash === prev.hash)) {
            return prev;
          }
          return pickBestTorrent(data.movie.torrents) ?? null;
        });
      } catch {
        if (active && !hasCached) {
          setMovieError("Network error while loading movie details.");
        }
      } finally {
        if (active) {
          setLoadingMovie(false);
          setLoadedSourcesMovieId(movieId);
        }
      }
    };

    loadDetails();

    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, [movieId]);

  // Poll live download speed & peer count while streaming
  useEffect(() => {
    if (!infoHash) return;

    let active = true;
    const fetchStats = async () => {
      try {
        const res = await fetch(resolveBackendUrl(`/api/status/${infoHash}`));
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
    const interval = setInterval(fetchStats, lowEndMode ? LOW_END_STATS_POLL_MS : 2000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [infoHash, lowEndMode]);

  // Escape key exits Focus mode, Watch Mode modal, or Download modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
        setShowModeModal(false);
        setResolutionModalMode(null);
        setShowDownloadModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startStream = useCallback(
    async (targetMovie: Movie, preferredTorrent?: Torrent) => {
      const ranked = rankTorrentsForStreaming(targetMovie.torrents);
      const firstTorrent = preferredTorrent ?? selectedTorrent ?? ranked[0];
      if (!firstTorrent) {
        setStreamError("No playable torrent is available for this movie.");
        return;
      }

      // Try the requested/best quality first, then automatically fall back to other qualities / backup sources
      const candidates: Torrent[] = [
        firstTorrent,
        ...ranked.filter(
          (t) => (t.hash || t.url) !== (firstTorrent.hash || firstTorrent.url),
        ),
      ].slice(0, 4);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setEmbedUrl(null);
      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setStreamError(null);
      setStreamLoading(true);

      let lastServerError = "No active peers found for this movie right now.";

      try {
        for (let i = 0; i < candidates.length; i++) {
          const candidate = candidates[i];
          const prevCandidate = i > 0 ? candidates[i - 1] : null;

          setSelectedTorrent(candidate);
          setStreamStatusText(
            prevCandidate
              ? `No active peers for ${prevCandidate.quality || "stream"} — trying ${candidate.quality || "next quality"}...`
              : "Connecting to peers & preparing stream...",
          );

          const magnetLink = getMagnetLink(targetMovie, candidate);
          const torrentUrl = getTorrentDownloadUrl(candidate);
          const res = await fetch(resolveBackendUrl("/api/stream"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ magnetLink, torrentUrl }),
            signal: controller.signal,
          });

          let data: {
            streamUrl?: string;
            infoHash?: string;
            subtitles?: SubtitleTrack[];
            error?: string;
          } | null = null;
          try {
            data = await res.json();
          } catch {
            // Non-JSON response (e.g. proxy timeout)
          }

          if (res.ok && data?.streamUrl) {
            setStreamUrl(resolveBackendUrl(data.streamUrl));
            setVideoBuffering(true);
            setInfoHash(data.infoHash ?? null);
            setTorrentSubtitles(
              Array.isArray(data.subtitles)
                ? data.subtitles.map((sub) => ({
                    ...sub,
                    url: resolveBackendUrl(sub.url),
                  }))
                : [],
            );
            return;
          }

          // Non-JSON 5xx from Next.js proxy means the backend on port 3001 is down/unreachable
          if (!data && res.status >= 500) {
            setStreamError(
              "The streaming server is temporarily unavailable. Please try again in a moment or switch to Embed mode.",
            );
            return;
          }

          lastServerError =
            data?.error ||
            (res.status === 504
              ? `Timed out finding active peers for ${candidate.quality || "this stream"}.`
              : `Failed to start ${candidate.quality || "video"} stream.`);
        }

        setStreamError(
          candidates.length > 1
            ? `Tried ${candidates.map((c) => c.quality || "HD").join(" & ")} — no active peers responded right now.`
            : lastServerError,
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setStreamError(
          "Could not reach the streaming server. Please check your connection and try again.",
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamLoading(false);
          setStreamStatusText("Connecting to peers & preparing stream...");
        }
      }
    },
    [selectedTorrent, setTorrentSubtitles],
  );

  const startEmbed = useCallback(
    async (targetMovie: Movie, serverIndex?: number) => {
      const imdbId = targetMovie.imdb_code?.trim();
      if (!imdbId) {
        setStreamError("No IMDB ID is available for this movie.");
        return;
      }

      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setEmbedUrl(null);
      setStreamError(null);
      setStreamLoading(true);
      setStreamStatusText(
        typeof serverIndex === "number"
          ? `Connecting to ${EMBED_SERVERS[serverIndex] || "server"}...`
          : "Finding fastest available server...",
      );

      try {
        const params = new URLSearchParams({ id: imdbId, type: "movie" });
        if (typeof serverIndex === "number") {
          params.set("server", String(serverIndex));
        }
        const res = await fetch(`/api/universal?${params.toString()}`);
        const data = (await res.json()) as {
          success?: boolean;
          url?: string;
          serverIndex?: number;
          error?: string;
        };

        if (!res.ok || !data?.success || !data?.url) {
          setStreamError(
            data?.error ||
              "All servers failed. Try another server or Torrent mode.",
          );
          return;
        }

        if (typeof data.serverIndex === "number") {
          setSelectedServerOverride(data.serverIndex);
        }
        setEmbedUrl(data.url);
      } catch {
        setStreamError("Network error while fetching embed server.");
      } finally {
        setStreamLoading(false);
        setStreamStatusText("Connecting to peers & preparing stream...");
      }
    },
    [],
  );

  const handlePlay = useCallback(
    (targetMovie: Movie) => {
      if (effectivePlayerMode === "embed") {
        void startEmbed(targetMovie);
      } else {
        void startStream(targetMovie);
      }
    },
    [effectivePlayerMode, startEmbed, startStream],
  );

  const movieResolutionEntries = useMemo(
    () =>
      movie?.torrents
        ? buildTorrentResolutionOptions(movie.torrents, (t) => t.size || "")
        : [],
    [movie],
  );

  const handleChooseWatchMode = useCallback(
    (mode: "torrent" | "embed") => {
      setShowModeModal(false);
      setPlayerMode(mode);
      setStreamError(null);
      try {
        if (rememberChoice) {
          window.localStorage.setItem(PREFERRED_MODE_STORAGE_KEY, mode);
        } else {
          window.localStorage.removeItem(PREFERRED_MODE_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
      setResolutionModalMode(mode);
    },
    [rememberChoice],
  );

  const handleSelectResolution = useCallback(
    (option: ResolutionOption) => {
      const mode = resolutionModalMode;
      setResolutionModalMode(null);
      if (!movie || !mode) return;
      if (mode === "torrent") {
        const match = movieResolutionEntries.find(
          (e) => e.option.id === option.id,
        );
        const target = match?.torrent ?? selectedTorrent;
        setSelectedTorrent(target ?? null);
        void startStream(movie, target ?? undefined);
      } else {
        void startEmbed(movie);
      }
    },
    [
      resolutionModalMode,
      movie,
      movieResolutionEntries,
      selectedTorrent,
      startStream,
      startEmbed,
    ],
  );

  // Keyboard shortcuts (1 = Torrent, 2 = Embed) while Watch Mode modal is open
  useEffect(() => {
    if (!showModeModal || !movie) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "1" && torrentAvailability === "available") {
        e.preventDefault();
        handleChooseWatchMode("torrent");
      } else if (e.key === "2" && embedAvailability === "available") {
        e.preventDefault();
        handleChooseWatchMode("embed");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showModeModal,
    movie,
    torrentAvailability,
    embedAvailability,
    handleChooseWatchMode,
  ]);

  // Pre-warm the selected torrent in the background when in torrent mode
  // so peers connect and the opening ~1.5 MB buffers before the user even clicks Play
  useEffect(() => {
    if (
      effectivePlayerMode !== "torrent" ||
      !movie ||
      !selectedTorrent ||
      streamUrl ||
      streamLoading ||
      autoPlay
    ) {
      return;
    }
    const key = selectedTorrent.hash || selectedTorrent.url;
    if (!key || prefetchedHashRef.current === key) return;
    prefetchedHashRef.current = key;

    const controller = new AbortController();
    fetch(resolveBackendUrl("/api/prefetch"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        magnetLink: getMagnetLink(movie, selectedTorrent),
        torrentUrl: getTorrentDownloadUrl(selectedTorrent),
      }),
      signal: controller.signal,
    }).catch(() => {
      // Silent best-effort prefetch
    });

    return () => controller.abort();
  }, [
    effectivePlayerMode,
    movie,
    selectedTorrent,
    streamUrl,
    streamLoading,
    autoPlay,
  ]);

  // Track Continue Watching for Embed playback (cross-origin iframe)
  useEffect(() => {
    if (!embedUrl || !movie) return;

    const saveEmbedProgress = (force = false) => {
      const now = Date.now();
      if (!force && now - lastEmbedSaveAtRef.current < 30_000) return;
      lastEmbedSaveAtRef.current = now;
      upsertContinueWatching({
        key: `movie-${movie.id}`,
        id: movie.id,
        kind: "movie",
        title: movie.title_english || movie.title || "Movie",
        poster: movie.large_cover_image || movie.medium_cover_image || "",
        backdrop: movie.background_image || movie.large_cover_image,
        year: movie.year,
        genre: movie.genres?.[0],
        rating: movie.rating,
        href: `/movie/${movie.id}`,
        currentTime: 0,
        duration: 0,
        progress: 1,
      });
    };

    saveEmbedProgress(true);

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        saveEmbedProgress();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      saveEmbedProgress();
    };
  }, [embedUrl, movie]);

  // If user enabled Auto Play, start playing automatically once movie loads
  useEffect(() => {
    const canAutoPlay =
      !isCheckingSources &&
      (effectivePlayerMode === "embed"
        ? embedAvailability === "available"
        : torrentAvailability === "available");
    if (
      autoPlay &&
      movie &&
      canAutoPlay &&
      !autoPlayedRef.current &&
      !embedUrl &&
      !streamUrl &&
      !streamLoading &&
      !streamError
    ) {
      autoPlayedRef.current = true;
      handlePlay(movie);
    }
  }, [
    autoPlay,
    isCheckingSources,
    effectivePlayerMode,
    embedAvailability,
    torrentAvailability,
    movie,
    embedUrl,
    streamUrl,
    streamLoading,
    streamError,
    handlePlay,
  ]);

  const handleCancelStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamLoading(false);
    setStreamError(null);
  };

  const handleToggleAutoPlay = () => {
    const next = !autoPlay;
    setAutoPlay(next);
    try {
      window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "home") {
      router.push("/");
    } else if (tab === "movies" || tab === "series" || tab === "anime" || tab === "sports") {
      router.push(`/${tab}`);
    } else {
      router.push(`/?tab=${tab}`);
    }
  };

  const handleSearchIconClick = () => {
    router.push("/?focusSearch=1");
  };

  const saved = movie ? isInMyList(movie.id) : false;
  const backdropUrl =
    movie?.large_screenshot_image1 ||
    movie?.background_image_original ||
    movie?.background_image ||
    movie?.large_cover_image ||
    "";
  const posterUrl = movie?.large_cover_image || movie?.medium_cover_image || "";
  const description =
    movie?.description_full ||
    movie?.description_intro ||
    movie?.summary ||
    "No synopsis available for this title yet.";
  const ratingPct = movie?.rating
    ? Math.min(100, Math.max(0, (movie.rating / 10) * 100))
    : 0;
  const progressPct = streamStats
    ? Math.min(100, Math.max(0, streamStats.progress * 100))
    : 0;
  const activeQualityLabel = selectedTorrent?.quality || "HD";

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-transparent text-white flex flex-col"
    >
      <TvRemoteNavigation rootRef={rootRef} />
      {/* Focus mode dimmed backdrop */}
      {focusMode && (
        <div
          onClick={() => setFocusMode(false)}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/88 backdrop-blur-xs transition-opacity cursor-pointer"
        />
      )}

      {/* Top Navigation */}
      <div className="relative z-30">
        <Navbar
          activeTab="movies"
          myListCount={myList.length}
          onSelectTab={handleSelectNavTab}
          onSearchIconClick={handleSearchIconClick}
        />
      </div>

      <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-12 sm:pb-16">
        {/* Back / Return + Help row */}
        <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push("/movies");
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
          <WatchHelpButton
            variant="movie"
            className="rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
          />
        </div>
        {loadingMovie && !movie ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="aspect-video w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
              <div className="h-12 w-full rounded-xl arvl-shimmer border border-white/[0.06]" />
            </div>
            <div className="lg:col-span-4 xl:col-span-3 space-y-4">
              <div className="h-5 w-48 rounded arvl-shimmer" />
              <div className="h-[520px] w-full rounded-2xl arvl-shimmer border border-white/[0.08]" />
            </div>
          </div>
        ) : movieError || !movie ? (
          <div className="max-w-xl mx-auto mt-12 rounded-2xl bg-[#101424] border border-white/[0.08] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Movie unavailable</h1>
            <p className="mt-2 text-sm text-slate-400">
              {movieError || "We couldn't find that movie right now."}
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-sm font-semibold text-white transition"
            >
              ← Back to Home
            </Link>
          </div>
        ) : (
          <>
            {/* Main Two-Column Watch Layout (matches reference screenshot) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Video Player Stage + Utility Bar */}
              <div
                className={`lg:col-span-8 xl:col-span-9 flex flex-col ${
                  focusMode ? "relative z-50" : ""
                }`}
              >
                {/* 16:9 Player Frame */}
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
                  {embedUrl ? (
                    <iframe
                      key={`${embedUrl}-${popupShield ? "shield" : "open"}`}
                      src={embedUrl}
                      title={movie.title_english}
                      className="absolute top-0 left-0 h-full w-full border-0 bg-black"
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      sandbox={popupShield ? EMBED_SANDBOX : undefined}
                      scrolling="no"
                    />
                  ) : streamUrl ? (
                    <EnhancedVideoPlayer
                      videoRef={videoRef}
                      src={streamUrl}
                      downloadProgress={streamStats?.progress ?? 0}
                      poster={backdropUrl || undefined}
                      title={movie.title_english || movie.title}
                      subtitleSizeClass={`sub-size-${subtitleSize}`}
                      onLoadedMetadata={enableActiveTextTrack}
                      onLoadStart={() => setVideoBuffering(true)}
                      onWaiting={() => setVideoBuffering(true)}
                      onStalled={(e) => {
                        const v = e.currentTarget;
                        if (!v.paused && v.readyState < 3) {
                          setVideoBuffering(true);
                        }
                      }}
                      onCanPlay={() => setVideoBuffering(false)}
                      onCanPlayThrough={() => setVideoBuffering(false)}
                      onSeeked={(e) => {
                        if (e.currentTarget.readyState >= 2) {
                          setVideoBuffering(false);
                        }
                      }}
                      onPlaying={() => {
                        setVideoBuffering(false);
                        const v = videoRef.current;
                        if (movie && v) {
                          upsertContinueWatching({
                            key: `movie-${movie.id}`,
                            id: movie.id,
                            kind: "movie",
                            title: movie.title_english || movie.title || "Movie",
                            poster: movie.large_cover_image || movie.medium_cover_image || "",
                            backdrop: movie.background_image || movie.large_cover_image,
                            year: movie.year,
                            genre: movie.genres?.[0],
                            rating: movie.rating,
                            href: `/movie/${movie.id}`,
                            currentTime: v.currentTime || 0,
                            duration: Number.isFinite(v.duration) ? v.duration : (movie.runtime ? movie.runtime * 60 : 0),
                            progress: v.duration > 0 ? (v.currentTime / v.duration) * 100 : 5,
                          });
                        }
                      }}
                      onTimeUpdate={() => {
                        const v = videoRef.current;
                        if (v && !v.paused && v.readyState >= 3) {
                          setVideoBuffering(false);
                        }
                        if (!movie || !v || !Number.isFinite(v.duration) || v.duration <= 0) return;
                        if (Math.floor(v.currentTime) % 5 !== 0) return;
                        upsertContinueWatching({
                          key: `movie-${movie.id}`,
                          id: movie.id,
                          kind: "movie",
                          title: movie.title_english || movie.title || "Movie",
                          poster: movie.large_cover_image || movie.medium_cover_image || "",
                          backdrop: movie.background_image || movie.large_cover_image,
                          year: movie.year,
                          genre: movie.genres?.[0],
                          rating: movie.rating,
                          href: `/movie/${movie.id}`,
                          currentTime: v.currentTime,
                          duration: v.duration,
                        });
                      }}
                      onError={() => {
                        setVideoBuffering(false);
                        setStreamUrl(null);
                        setInfoHash(null);
                        setStreamStats(null);
                        setStreamError(
                          "Your browser could not play this torrent format or the stream dropped. Try another quality or switch to Embed mode.",
                        );
                      }}
                      overlay={
                        videoBuffering ? (
                          <StreamLoader
                            overlay
                            label="Buffering stream..."
                            sublabel={
                              streamStats
                                ? `${formatSpeed(streamStats.downloadSpeed)} · ${streamStats.numPeers} peer${streamStats.numPeers === 1 ? "" : "s"} · ${progressPct.toFixed(1)}% buffered`
                                : `${activeQualityLabel}${selectedTorrent?.size ? ` · ${selectedTorrent.size}` : ""}`
                            }
                          />
                        ) : null
                      }
                    >
                      {activeVttUrl && activeSubtitleTrack && (
                        <track
                          key={activeVttUrl}
                          kind="subtitles"
                          src={activeVttUrl}
                          srcLang={activeSubtitleTrack.lang}
                          label={activeSubtitleTrack.label}
                          default
                        />
                      )}
                    </EnhancedVideoPlayer>
                  ) : (
                    <>
                      {/* Backdrop artwork */}
                      {backdropUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={backdropUrl}
                          alt={movie.title_english}
                          className="absolute inset-0 h-full w-full object-cover object-center"
                        />
                      )}

                      {/* Cinematic gradient vignette */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/30" />

                      {/* Center Play / Loading / Error state */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-3 sm:p-6 text-center">
                        {streamLoading ? (
                          <StreamLoader
                            label={streamStatusText}
                            sublabel={[
                              activeQualityLabel,
                              selectedTorrent?.size,
                              typeof selectedTorrent?.seeds === "number"
                                ? `${selectedTorrent.seeds} seeds`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                            onCancel={handleCancelStream}
                          />
                        ) : streamError ? (
                          <div className="flex flex-col items-center gap-3 rounded-2xl bg-black/75 backdrop-blur-md border border-red-500/35 px-6 py-5 max-w-md">
                            <p className="text-sm text-red-300">
                              {streamError}
                            </p>
                            <button
                              type="button"
                              onClick={() => handlePlay(movie)}
                              className="px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                            >
                              Try Again
                            </button>
                          </div>
                        ) : isMovieUnavailable ? (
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
                                This movie is not available
                              </p>
                              <p className="text-xs leading-relaxed text-slate-300/90">
                                No torrent or embed streams are available across
                                all servers, sources, and resolutions right now.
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
                            onClick={() => {
                              try {
                                const savedMode = window.localStorage.getItem(
                                  PREFERRED_MODE_STORAGE_KEY,
                                );
                                if (
                                  savedMode === "torrent" &&
                                  torrentAvailability === "available"
                                ) {
                                  setPlayerMode("torrent");
                                  setStreamError(null);
                                  void startStream(movie);
                                  return;
                                }
                                if (
                                  savedMode === "embed" &&
                                  embedAvailability === "available"
                                ) {
                                  setPlayerMode("embed");
                                  setStreamError(null);
                                  void startEmbed(movie);
                                  return;
                                }
                              } catch {
                                // ignore storage errors
                              }
                              setShowModeModal(true);
                            }}
                            className="group flex flex-col items-center gap-3 focus:outline-none cursor-pointer"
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
                              PLAY NOW
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Bottom overlay inside player (Title left, Quality / Status badge right) */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 py-4">
                        <h1 className="text-base sm:text-lg font-bold text-white drop-shadow line-clamp-1">
                          {movie.title_english}
                        </h1>
                        {isMovieUnavailable ? (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/80 backdrop-blur-md border border-red-400/35 text-xs font-semibold text-red-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                            <span>Not Available</span>
                          </span>
                        ) : (
                          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300">
                            <span>★</span>
                            <span>
                              {selectedTorrent?.type
                                ? `${selectedTorrent.type.toUpperCase()} · ${activeQualityLabel}`
                                : activeQualityLabel}
                            </span>
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Live torrent buffer bar (when streaming) */}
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

                {embedUrl && (
                  <EmbedShieldNotice
                    popupShield={popupShield}
                    onTogglePopupShield={togglePopupShield}
                    adFreeAlternative="Torrent"
                    isMainAdFreeServer={selectedServer < MAIN_EMBED_SERVER_COUNT}
                    serverName={EMBED_SERVERS[selectedServer]}
                  />
                )}

                {/* Player Utility & Quality Control Bar (matches screenshot bottom bar) */}
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#101424]/85 border border-white/[0.08] px-4 py-3">
                  <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Player Source Toggle: Torrent (ad-free) vs Embed */}
                    <div className="inline-flex items-center rounded-lg bg-white/[0.05] p-0.5 border border-white/[0.08]">
                      <button
                        type="button"
                        disabled={torrentAvailability !== "available"}
                        aria-busy={torrentAvailability === "loading"}
                        title={
                          torrentAvailability === "loading"
                            ? "Checking torrent sources..."
                            : torrentAvailability === "unavailable"
                              ? "Torrent is not available for this movie"
                              : "Ad-free direct torrent stream"
                        }
                        onClick={() => {
                          setPlayerMode("torrent");
                          setStreamError(null);
                          if (embedUrl) {
                            setEmbedUrl(null);
                            void startStream(movie);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                          torrentAvailability !== "available"
                            ? torrentAvailability === "loading"
                              ? "text-slate-300 cursor-wait"
                              : "text-slate-500 cursor-not-allowed"
                            : effectivePlayerMode === "torrent"
                              ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)] cursor-pointer"
                              : "text-slate-300 hover:text-white cursor-pointer"
                        }`}
                      >
                        {torrentAvailability === "loading" && (
                          <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#9AB5FF] border-t-transparent animate-spin" />
                        )}
                        <span>Torrent</span>
                        {torrentAvailability === "loading" && (
                          <span className="text-[10px] font-medium text-[#9AB5FF]/85">
                            Loading
                          </span>
                        )}
                        {torrentAvailability === "unavailable" && (
                          <span className="text-[10px] font-medium text-red-300/90">
                            Not available
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={embedAvailability !== "available"}
                        aria-busy={embedAvailability === "loading"}
                        title={
                          embedAvailability === "loading"
                            ? "Checking embed sources..."
                            : embedAvailability === "unavailable"
                              ? "Embed is not available for this movie"
                              : "External embed server (sometimes shows ads)"
                        }
                        onClick={() => {
                          setPlayerMode("embed");
                          setStreamError(null);
                          if (streamUrl || embedUrl) {
                            void startEmbed(movie);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                          embedAvailability !== "available"
                            ? embedAvailability === "loading"
                              ? "text-slate-300 cursor-wait"
                              : "text-slate-500 cursor-not-allowed"
                            : effectivePlayerMode === "embed"
                              ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)] cursor-pointer"
                              : "text-slate-300 hover:text-white cursor-pointer"
                        }`}
                      >
                        {embedAvailability === "loading" && (
                          <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                        )}
                        <span>Embed</span>
                        {embedAvailability === "loading" && (
                          <span className="text-[10px] font-medium text-emerald-300/80">
                            Loading
                          </span>
                        )}
                        {embedAvailability === "unavailable" && (
                          <span className="text-[10px] font-medium text-red-300/90">
                            Not available
                          </span>
                        )}
                      </button>
                    </div>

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

                    {/* Subtitles (CC) — Bundled Torrent + OpenSubtitles v3 + Local .srt */}
                    <SubtitleControls
                      tracks={allSubtitles}
                      selectedTrackId={selectedSubtitleId}
                      loadingList={subtitlesLoadingList}
                      loadingTrack={subtitleTrackLoading}
                      error={subtitleError}
                      offsetSeconds={subtitleOffset}
                      subtitleSize={subtitleSize}
                      onSelectTrack={handleSelectSubtitle}
                      onChangeOffset={setSubtitleOffset}
                      onChangeSize={handleChangeSubtitleSize}
                      onUploadFile={handleUploadSubtitle}
                    />
                    </div>

                    {/* Unavailability Notice or Embed Server Picker */}
                    {isMovieUnavailable ? (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 w-fit">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                        <span>
                          This movie is not available on any server, source, or
                          resolution.
                        </span>
                      </div>
                    ) : isCheckingSources ? (
                      <div className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-400">
                        <span className="h-3 w-3 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                        <span>
                          {embedAvailability === "loading" &&
                          torrentAvailability === "loading"
                            ? "Checking embed servers & torrent sources..."
                            : embedAvailability === "loading"
                              ? "Checking embed servers..."
                              : "Checking torrent sources..."}
                        </span>
                      </div>
                    ) : effectivePlayerMode === "embed" &&
                      embedAvailability === "available" ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-emerald-400/90 font-medium mr-0.5 hidden sm:inline">
                          No-Ads:
                        </span>
                        {EMBED_SERVERS.map((serverName, index) => {
                          const isSelected = selectedServer === index;
                          const isMain = index < MAIN_EMBED_SERVER_COUNT;
                          return (
                            <span
                              key={serverName}
                              className="inline-flex items-center gap-1.5"
                            >
                              {index === MAIN_EMBED_SERVER_COUNT && (
                                <span className="h-3.5 w-px bg-white/15 mx-0.5" aria-hidden="true" />
                              )}
                              <button
                                type="button"
                                disabled={streamLoading || !movie.imdb_code}
                                onClick={() => {
                                  setSelectedServerOverride(index);
                                  void startEmbed(movie, index);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                  isSelected
                                    ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                                    : isMain
                                      ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 hover:bg-emerald-500/25 hover:text-white"
                                      : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                                }`}
                              >
                                {serverName}
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    ) : null}

                    {/* Quality / Torrent Selector (only in Torrent mode) */}
                    {!isCheckingSources &&
                      effectivePlayerMode === "torrent" &&
                      movie.torrents &&
                      movie.torrents.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">
                            Quality:
                          </span>
                          {rankTorrentsForStreaming(movie.torrents)
                            .slice(0, 6)
                            .map((t) => {
                              const isSelected = selectedTorrent?.hash === t.hash;
                              const sourceTag =
                                t.type === "torrentio"
                                  ? "TIO"
                                  : t.type === "tpb"
                                    ? "TPB"
                                    : t.type === "nyaa"
                                      ? "NYAA"
                                      : null;
                              return (
                                <button
                                  key={`${t.hash}-${t.quality}-${t.type ?? ""}`}
                                  type="button"
                                  disabled={streamLoading}
                                  title={`${t.quality || "HD"}${sourceTag ? ` · ${sourceTag}` : ""}${t.size ? ` · ${t.size}` : ""}${typeof t.seeds === "number" ? ` · ${t.seeds} seeds` : ""}${t.title ? `\n${t.title}` : ""}`}
                                  onClick={() => {
                                    setSelectedTorrent(t);
                                    if (streamUrl) {
                                      startStream(movie, t);
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                    isSelected
                                      ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                                      : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white"
                                  }`}
                                >
                                  {t.quality || "HD"}
                                  {sourceTag ? (
                                    <span className="ml-1 opacity-80 text-[10px] uppercase">
                                      {sourceTag}
                                    </span>
                                  ) : null}
                                  {t.size ? (
                                    <span className="ml-1 opacity-70 font-normal">
                                      {t.size}
                                    </span>
                                  ) : null}
                                </button>
                              );
                            })}
                        </div>
                      )}
                  </div>

                  {/* Watch Trailer button — anchored at the very end of the bar */}
                  <TrailerButton
                    youtubeId={movie.yt_trailer_code}
                    title={movie.title_english || movie.title || "Movie"}
                  />
                </div>
              </div>

              {/* RIGHT: Movie Info Sidebar + Share Card */}
              <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
                {/* Movie Details Card */}
                <div className="relative rounded-2xl bg-[#111524] border border-white/[0.08] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
                  {/* Subtle blurred backdrop glow at the top of the card */}
                  {backdropUrl && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden opacity-25"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={backdropUrl}
                        alt=""
                        className="h-full w-full object-cover blur-xl scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#111524]" />
                    </div>
                  )}

                  <div className="relative p-5 sm:p-6 space-y-6">
                    {/* Poster + Title + Add to My List + Badges */}
                    <div className="flex gap-4">
                      <div className="shrink-0 w-24 sm:w-[104px] aspect-[2/3] rounded-xl overflow-hidden bg-[#181E34] border border-white/10 shadow-lg">
                        {posterUrl && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={posterUrl}
                            alt={movie.title_english}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-start">
                        <h2 className="text-lg font-extrabold text-white leading-snug line-clamp-2">
                          {movie.title_english}
                        </h2>

                        <button
                          type="button"
                          onClick={() => toggleMyList(movie)}
                          className={`mt-2.5 self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            saved
                              ? "bg-[#2F6BFF]/25 border-[#2F6BFF]/60 text-[#9AB5FF]"
                              : "bg-white/[0.07] border-white/15 text-slate-200 hover:bg-white/[0.14] hover:text-white"
                          }`}
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            viewBox="0 0 24 24"
                            fill={saved ? "currentColor" : "none"}
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                          </svg>
                          <span>{saved ? "In My List" : "Add to My List"}</span>
                        </button>

                        {/* IMDb + Quality + Year + Runtime badges */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px]">
                          {movie.rating > 0 && (
                            <span className="inline-flex items-center rounded overflow-hidden border border-amber-400/40 font-bold">
                              <span className="bg-amber-400 text-black px-1.5 py-0.5 leading-none">
                                IMDb
                              </span>
                              <span className="bg-black/60 text-amber-300 px-1.5 py-0.5 leading-none">
                                {movie.rating.toFixed(1)}
                              </span>
                            </span>
                          )}

                          <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-200 font-semibold leading-none">
                            {activeQualityLabel}
                          </span>

                          {movie.year > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                              {movie.year}
                            </span>
                          )}

                          {movie.runtime && movie.runtime > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                              {movie.runtime} min
                            </span>
                          ) : null}

                          {movie.mpa_rating && (
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-300 leading-none">
                              {movie.mpa_rating}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Synopsis */}
                    <p className="text-[13px] sm:text-sm leading-6 text-slate-300/90 line-clamp-6">
                      {description}
                    </p>

                    {/* Structured Metadata Table */}
                    <dl className="space-y-3.5 border-t border-white/[0.07] pt-5 text-xs sm:text-[13px]">
                      {movie.genres && movie.genres.length > 0 && (
                        <div className="grid grid-cols-[84px_1fr] items-start gap-3">
                          <dt className="text-slate-500 pt-0.5">Genres</dt>
                          <dd className="flex flex-wrap gap-2">
                            {movie.genres.map((g) => (
                              <Link
                                key={g}
                                href={`/?genre=${encodeURIComponent(g)}`}
                                className="px-2.5 py-0.5 rounded-full bg-white/[0.06] hover:bg-[#2F6BFF]/25 border border-white/10 hover:border-[#2F6BFF]/50 text-[11px] font-medium text-slate-200 transition"
                              >
                                {g}
                              </Link>
                            ))}
                          </dd>
                        </div>
                      )}

                      {movie.language && (
                        <div className="grid grid-cols-[84px_1fr] gap-3">
                          <dt className="text-slate-500">Language</dt>
                          <dd className="text-slate-200 font-medium">
                            {formatLanguage(movie.language)}
                          </dd>
                        </div>
                      )}

                      {movie.year > 0 && (
                        <div className="grid grid-cols-[84px_1fr] gap-3">
                          <dt className="text-slate-500">Released</dt>
                          <dd className="text-slate-200 font-medium">
                            {movie.year}
                          </dd>
                        </div>
                      )}

                      {movie.cast && movie.cast.length > 0 && (
                        <div className="grid grid-cols-[84px_1fr] gap-3">
                          <dt className="text-slate-500">Cast</dt>
                          <dd className="text-slate-200 font-medium leading-relaxed">
                            {movie.cast
                              .slice(0, 5)
                              .map((c) => c.name)
                              .join(", ")}
                          </dd>
                        </div>
                      )}

                      {movie.date_uploaded && (
                        <div className="grid grid-cols-[84px_1fr] gap-3">
                          <dt className="text-slate-500">Updated</dt>
                          <dd className="text-slate-200 font-medium">
                            {formatUploadDate(movie.date_uploaded)}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {/* Rating Bar Footer */}
                    {movie.rating > 0 && (
                      <div className="border-t border-white/[0.07] pt-4 flex items-center gap-3">
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-amber-400 text-sm">★</span>
                          <span className="text-sm font-bold text-white">
                            {movie.rating.toFixed(1)}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            /10
                          </span>
                        </div>

                        <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#60A5FA]"
                            style={{ width: `${ratingPct}%` }}
                          />
                        </div>

                        {typeof movie.like_count === "number" &&
                        movie.like_count > 0 ? (
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {movie.like_count.toLocaleString()} likes
                          </span>
                        ) : movie.imdb_code ? (
                          <a
                            href={`https://www.imdb.com/title/${movie.imdb_code}`}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 text-[11px] text-amber-300/90 hover:text-amber-300 underline"
                          >
                            IMDb
                          </a>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>

                {/* Download Torrent Card */}
                {downloadableTorrents.length > 0 && (
                  <div className="rounded-2xl bg-[#111524] border border-white/[0.08] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <svg
                          className="h-4 w-4 text-emerald-400"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 3v12" />
                          <path d="m7 10 5 5 5-5" />
                          <path d="M5 20h14" />
                        </svg>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                          Download Torrent
                        </h3>
                      </div>
                      {downloadableTorrents.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setShowDownloadModal(true)}
                          className="text-[11px] font-medium text-[#7FA6FF] hover:text-white transition cursor-pointer"
                        >
                          All ({downloadableTorrents.length})
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {downloadableTorrents.slice(0, 4).map((t) => {
                        const directUrl = getTorrentDownloadUrl(t);
                        const magnetUrl = getMagnetLink(movie, t);
                        const href = directUrl || magnetUrl;
                        const qualityLabel = t.quality || "HD";
                        const typeLabel = t.type ? t.type.toUpperCase() : "";
                        return (
                          <a
                            key={`dl-card-${t.hash}-${t.quality}-${t.type ?? ""}`}
                            href={href}
                            download={directUrl ? true : undefined}
                            target={directUrl ? "_blank" : undefined}
                            rel={directUrl ? "noreferrer" : undefined}
                            title={`Download ${qualityLabel}${typeLabel ? ` ${typeLabel}` : ""}${t.size ? ` · ${t.size}` : ""}${typeof t.seeds === "number" ? ` · ${t.seeds} seeds` : ""}`}
                            className="group flex flex-col justify-between gap-1 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 border border-white/[0.08] hover:border-emerald-400/40 px-3 py-2 text-left transition"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-white group-hover:text-emerald-200">
                                {qualityLabel}
                              </span>
                              <span className="text-[10px] font-medium text-emerald-400/90 uppercase">
                                {directUrl ? ".torrent" : "Magnet"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                              <span className="truncate">
                                {[typeLabel, t.size].filter(Boolean).join(" · ") || "Torrent"}
                              </span>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

              </aside>
            </div>

            {/* Related Movies (Most Popular + Latest Releases) */}
            <RelatedTitles
              type="movie"
              currentId={movie.id}
              currentImdbCode={movie.imdb_code}
              genres={movie.genres}
            />
          </>
        )}
      </main>

      {/* Choose How to Watch Modal */}
      {showModeModal && movie && (
        <div
          role="dialog"
          aria-modal="true"
          data-tv-focus-scope=""
          aria-labelledby="watch-mode-modal-title"
          onClick={() => setShowModeModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_150ms_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[580px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-4 sm:p-7 transition-all duration-200"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="watch-mode-modal-title"
                  className="text-xl sm:text-[22px] font-bold text-white tracking-tight"
                >
                  How do you want to watch?
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                  Choose a source for{" "}
                  <span className="text-white font-semibold">
                    {movie.title_english || movie.title}
                  </span>
                  . You can switch anytime from the player.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModeModal(false)}
                aria-label="Close"
                className="shrink-0 h-9 w-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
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
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {(torrentAvailability === "loading" ||
              embedAvailability === "loading") && (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 flex items-center gap-2.5 rounded-xl bg-[#5B7CFF]/12 border border-[#5B7CFF]/30 px-3.5 py-2.5 text-xs text-[#BFD0FF]"
              >
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[#8AA5FF] border-t-transparent animate-spin" />
                <span>
                  <strong className="font-semibold text-white">
                    Please wait
                  </strong>{" "}
                  — loading{" "}
                  {torrentAvailability === "loading" &&
                  embedAvailability === "loading"
                    ? "available sources"
                    : torrentAvailability === "loading"
                      ? "torrent sources"
                      : "embed sources"}
                  . This will update automatically in a moment.
                </span>
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Torrent Card */}
              <button
                type="button"
                disabled={torrentAvailability !== "available"}
                aria-busy={torrentAvailability === "loading"}
                onClick={() => handleChooseWatchMode("torrent")}
                className={`group flex flex-col text-left rounded-2xl border p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                  torrentAvailability === "available"
                    ? "bg-[#1A2136] hover:bg-[#1E2740] border-[#5B7CFF]/75 hover:border-[#7492FF] shadow-[0_0_24px_rgba(79,117,255,0.22)] cursor-pointer focus-visible:ring-[#5B7CFF]"
                    : torrentAvailability === "loading"
                      ? "bg-[#171E33] border-[#5B7CFF]/40 cursor-wait focus-visible:ring-[#5B7CFF]"
                      : "bg-[#141824] border-white/[0.07] cursor-not-allowed focus-visible:ring-white/20"
                }`}
              >
                <div className="w-full flex items-start justify-between gap-2">
                  <span
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center ${
                      torrentAvailability === "available"
                        ? "bg-[#5B7CFF]/15 border-[#5B7CFF]/25 text-[#8AA5FF]"
                        : torrentAvailability === "loading"
                          ? "bg-[#5B7CFF]/15 border-[#5B7CFF]/30"
                          : "bg-white/[0.04] border-white/[0.08] text-slate-500"
                    }`}
                  >
                    {torrentAvailability === "loading" ? (
                      <span className="h-4 w-4 rounded-full border-2 border-[#8AA5FF] border-t-transparent animate-spin" />
                    ) : (
                      <svg
                        className="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 4v11" />
                        <path d="m7 11 5 5 5-5" />
                        <path d="M5 19h14" />
                      </svg>
                    )}
                  </span>
                  {torrentAvailability === "available" ? (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#5B7CFF] text-[11px] font-semibold text-white shadow-sm">
                      Best quality
                    </span>
                  ) : torrentAvailability === "loading" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5B7CFF]/15 border border-[#5B7CFF]/35 text-[11px] font-semibold text-[#9AB5FF]">
                      <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#9AB5FF] border-t-transparent animate-spin" />
                      <span>Please wait...</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/35 text-[11px] font-semibold text-red-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      <span>Not available</span>
                    </span>
                  )}
                </div>

                <div
                  className={`mt-4 text-base font-bold ${
                    torrentAvailability === "available"
                      ? "text-white"
                      : torrentAvailability === "loading"
                        ? "text-white/90"
                        : "text-slate-400"
                  }`}
                >
                  Torrent
                </div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    torrentAvailability === "available"
                      ? "text-slate-400 group-hover:text-slate-300"
                      : torrentAvailability === "loading"
                        ? "text-slate-400"
                        : "text-slate-500"
                  }`}
                >
                  {torrentAvailability === "available"
                    ? "Ad-free, full HD and up. Takes a little longer to buffer before playback starts."
                    : torrentAvailability === "loading"
                      ? "Please wait — loading available torrent sources for this movie."
                      : "No torrent sources are currently available for this movie."}
                </p>

                <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
                  {torrentAvailability === "available" ? (
                    <>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                        Ad-free
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                        1080p+
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                        ~20s start
                      </span>
                    </>
                  ) : torrentAvailability === "loading" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#5B7CFF]/10 border border-[#5B7CFF]/25 text-[11px] font-medium text-[#9AB5FF]">
                      <span className="h-2 w-2 rounded-full bg-[#5B7CFF] animate-pulse" />
                      <span>Please wait, checking torrents...</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-md bg-red-500/10 border border-red-400/25 text-[11px] font-medium text-red-300/90">
                      Not available
                    </span>
                  )}
                </div>
              </button>

              {/* Embed Card */}
              <button
                type="button"
                disabled={embedAvailability !== "available"}
                aria-busy={embedAvailability === "loading"}
                onClick={() => handleChooseWatchMode("embed")}
                className={`group flex flex-col text-left rounded-2xl border p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                  embedAvailability === "available"
                    ? "bg-[#171C2B] hover:bg-[#1D2336] border-white/[0.08] hover:border-emerald-400/50 cursor-pointer focus-visible:ring-emerald-400"
                    : embedAvailability === "loading"
                      ? "bg-[#161C2B] border-emerald-400/35 cursor-wait focus-visible:ring-emerald-400"
                      : "bg-[#141824] border-white/[0.07] cursor-not-allowed focus-visible:ring-white/20"
                }`}
              >
                <div className="w-full flex items-start justify-between gap-2">
                  <span
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center ${
                      embedAvailability === "available"
                        ? "bg-emerald-500/15 border-emerald-400/20 text-emerald-400"
                        : embedAvailability === "loading"
                          ? "bg-emerald-500/15 border-emerald-400/30"
                          : "bg-white/[0.04] border-white/[0.08] text-slate-500"
                    }`}
                  >
                    {embedAvailability === "loading" ? (
                      <span className="h-4 w-4 rounded-full border-2 border-emerald-300 border-t-transparent animate-spin" />
                    ) : (
                      <svg
                        className="h-5 w-5 fill-current"
                        viewBox="0 0 24 24"
                      >
                        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
                      </svg>
                    )}
                  </span>
                  {embedAvailability === "available" ? (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-semibold text-emerald-300">
                      Instant
                    </span>
                  ) : embedAvailability === "loading" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                      <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                      <span>Please wait...</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/35 text-[11px] font-semibold text-red-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                      <span>Not available</span>
                    </span>
                  )}
                </div>

                <div
                  className={`mt-4 text-base font-bold ${
                    embedAvailability === "available"
                      ? "text-white"
                      : embedAvailability === "loading"
                        ? "text-white/90"
                        : "text-slate-400"
                  }`}
                >
                  Embed
                </div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    embedAvailability === "available"
                      ? "text-slate-400 group-hover:text-slate-300"
                      : embedAvailability === "loading"
                        ? "text-slate-400"
                        : "text-slate-500"
                  }`}
                >
                  {embedAvailability === "available"
                    ? "Starts right away via external servers. Sometimes shows provider ads."
                    : embedAvailability === "loading"
                      ? "Please wait — checking available embed servers for this movie."
                      : "No embed sources are currently available for this movie."}
                </p>

                <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
                  {embedAvailability === "available" ? (
                    <>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                        720p
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                        Starts instantly
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-400/25 text-[11px] font-medium text-amber-200">
                        May have ads
                      </span>
                    </>
                  ) : embedAvailability === "loading" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Please wait, checking embed...</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-md bg-red-500/10 border border-red-400/25 text-[11px] font-medium text-red-300/90">
                      Not available
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* Footer: Remember choice + Keyboard shortcuts */}
            <div className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={rememberChoice}
                onClick={() => {
                  const next = !rememberChoice;
                  setRememberChoice(next);
                  if (!next) {
                    try {
                      window.localStorage.removeItem(
                        PREFERRED_MODE_STORAGE_KEY,
                      );
                    } catch {
                      // ignore storage errors
                    }
                  }
                }}
                className="inline-flex items-center gap-2.5 text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFF] rounded-md"
              >
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    rememberChoice ? "bg-[#5B7CFF]" : "bg-white/[0.14]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-slate-200 shadow transition-transform ${
                      rememberChoice ? "translate-x-[18px]" : "translate-x-[3px]"
                    }`}
                  />
                </span>
                <span>Remember my choice</span>
              </button>

              <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    torrentAvailability !== "available" ? "opacity-40" : ""
                  }`}
                >
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                    1
                  </kbd>
                  <span>Torrent</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    embedAvailability !== "available" ? "opacity-40" : ""
                  }`}
                >
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                    2
                  </kbd>
                  <span>Embed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                    Esc
                  </kbd>
                  <span>Close</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resolution Picker Modal */}
      <ResolutionPickerModal
        open={Boolean(resolutionModalMode && movie)}
        mode={resolutionModalMode ?? "embed"}
        title={movie ? movie.title_english || movie.title || "Movie" : ""}
        options={
          resolutionModalMode === "torrent"
            ? movieResolutionEntries.map((e) => e.option)
            : EMBED_RESOLUTION_OPTIONS
        }
        onSelect={handleSelectResolution}
        onBack={() => {
          setResolutionModalMode(null);
          setShowModeModal(true);
        }}
        onClose={() => setResolutionModalMode(null)}
      />

      {/* Download Torrent Modal */}
      {showDownloadModal && movie && (
        <div
          role="dialog"
          aria-modal="true"
          data-tv-focus-scope=""
          aria-labelledby="download-torrent-modal-title"
          onClick={() => setShowDownloadModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_150ms_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] max-h-[88dvh] sm:max-h-[85vh] flex flex-col rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-4 sm:p-6 transition-all duration-200"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="download-torrent-modal-title"
                  className="text-lg sm:text-xl font-bold text-white tracking-tight"
                >
                  Download Torrent
                </h2>
                <p className="mt-1 text-xs sm:text-[13px] text-slate-400">
                  Choose a resolution for{" "}
                  <span className="text-white font-semibold">
                    {movie.title_english || movie.title}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Close"
                className="shrink-0 h-9 w-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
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
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-5 space-y-2.5 overflow-y-auto pr-1">
              {downloadableTorrents.map((t) => {
                const directUrl = getTorrentDownloadUrl(t);
                const magnetUrl = getMagnetLink(movie, t);
                const qualityLabel = t.quality || "HD";
                const typeLabel = t.type ? t.type.toUpperCase() : "";
                return (
                  <div
                    key={`dl-modal-${t.hash}-${t.quality}-${t.type ?? ""}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] px-4 py-3 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#2F6BFF]/20 border border-[#2F6BFF]/40 text-xs font-bold text-[#9AB5FF]">
                          {qualityLabel}
                        </span>
                        {typeLabel && (
                          <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[11px] font-semibold text-slate-300">
                            {typeLabel}
                          </span>
                        )}
                        {t.size && (
                          <span className="text-xs font-medium text-slate-300">
                            {t.size}
                          </span>
                        )}
                        {typeof t.seeds === "number" && (
                          <span className="text-[11px] text-emerald-400">
                            {t.seeds} seeds
                          </span>
                        )}
                      </div>
                      {t.title && (
                        <p className="mt-1 text-[11px] text-slate-400 truncate">
                          {t.title}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {directUrl && (
                        <a
                          href={directUrl}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 transition"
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
                            <path d="M12 3v12" />
                            <path d="m7 10 5 5 5-5" />
                            <path d="M5 20h14" />
                          </svg>
                          <span>.torrent</span>
                        </a>
                      )}
                      <a
                        href={magnetUrl}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          directUrl
                            ? "bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-slate-200"
                            : "bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200"
                        }`}
                      >
                        <span>Magnet</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
