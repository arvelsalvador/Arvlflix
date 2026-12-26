"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import StreamLoader from "@/components/StreamLoader";
import RelatedTitles from "@/components/RelatedTitles";
import TrailerButton from "@/components/TrailerButton";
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
  getDownloadableTorrents,
  getMagnetLink,
  getTorrentDownloadUrl,
} from "@/lib/torrent";
import {
  formatResolutionTooltip,
  parseResolutionTier,
  resolveMovieResolutionSources,
  type ResolutionTier,
} from "@/lib/mediaQuality";
import type { SourceAvailability } from "@/lib/useEmbedAvailability";
import {
  getCamMainServerOrder,
  getStandardMainServerOrder,
  isCamMovie,
  selectBestCamEmbedServer,
} from "@/lib/camServerSelection";
import { useCamServerFailover } from "@/lib/useCamServerFailover";
import { useEmbedReloadResume } from "@/lib/useEmbedReloadResume";
import type {
  Movie,
  MovieDetailResponse,
} from "@/types/movie";

const AUTOPLAY_STORAGE_KEY = "arvlflix_autoplay";

const MAIN_EMBED_SERVER_COUNT = 4;

const EMBED_SERVERS = [
  // Main default servers (working / clean)
  "BingeAPI",
  "VidPro",
  "EmbedWave",
  "VidLink",
  // Alternative servers (full of ads; Vidora has minimal ads)
  "VidFast",
  "CineSrc",
  "VidRock",
  "VixSrc",
  "Vidora",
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
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServerOverride, setSelectedServerOverride] = useState<
    number | null
  >(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState(
    `Connecting to ${EMBED_SERVERS[0]}...`,
  );
  const [streamError, setStreamError] = useState<string | null>(null);
  const [camFailoverActive, setCamFailoverActive] = useState(false);
  const [camFailoverOrder, setCamFailoverOrder] = useState<readonly number[]>(
    () => getStandardMainServerOrder("movie"),
  );
  const [embedTelemetry, setEmbedTelemetry] = useState<{
    key: string;
    confirmed: boolean;
    exhausted: boolean;
    resolution: ResolutionTier | null | undefined;
  }>({
    key: `movie:${movieId}`,
    confirmed: false,
    exhausted: false,
    resolution: undefined,
  });
  const embedTelemetryKey = `movie:${movieId}`;
  const embedPlaybackConfirmed =
    embedTelemetry.key === embedTelemetryKey && embedTelemetry.confirmed;
  const embedFailoverExhausted =
    embedTelemetry.key === embedTelemetryKey && embedTelemetry.exhausted;
  const detectedEmbedResolution =
    embedTelemetry.key === embedTelemetryKey
      ? embedTelemetry.resolution
      : undefined;

  // UI controls
  const [focusMode, setFocusMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(AUTOPLAY_STORAGE_KEY) === "true";
  });
  const [showDownloadModal, setShowDownloadModal] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const embedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoPlayedRef = useRef(false);
  const lastEmbedSaveAtRef = useRef(0);

  const { reloadNonce, resumeLabel, handleReload } = useEmbedReloadResume({
    mediaKey: `movie:${movieId}`,
    embedUrl,
    iframeRef: embedIframeRef,
  });

  const downloadableTorrents = useMemo(
    () => getDownloadableTorrents(movie?.torrents),
    [movie?.torrents],
  );

  const downloadOptions = useMemo<DownloadableOption[]>(() => {
    if (!movie) return [];
    return downloadableTorrents.map((t) => ({
      key: `${t.hash}-${t.quality ?? ""}-${t.type ?? ""}`,
      quality: t.quality || "HD",
      type: t.type,
      size: t.size,
      seeds: t.seeds,
      title: t.title,
      directUrl: getTorrentDownloadUrl(t),
      magnetUrl: getMagnetLink(movie, t),
    }));
  }, [movie, downloadableTorrents]);

  const loadingSources = loadedSourcesMovieId !== movieId;
  const embedAvailability: SourceAvailability = movie?.imdb_code
    ? "available"
    : loadingSources
      ? "loading"
      : "unavailable";
  const selectedServer = selectedServerOverride ?? 0;

  const isCheckingSources = embedAvailability === "loading";
  const isMovieUnavailable = embedAvailability === "unavailable";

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
    };
  }, [movieId]);

  // Escape key exits Focus mode or Download modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
        setShowDownloadModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startEmbed = useCallback(
    async (targetMovie: Movie, serverIndex?: number, fromCamFailover = false) => {
      const imdbId = targetMovie.imdb_code?.trim();
      if (!imdbId) {
        setStreamError("No IMDB ID is available for this movie.");
        return;
      }

      const isManualPick =
        !fromCamFailover &&
        typeof serverIndex === "number" &&
        serverIndex >= 0 &&
        serverIndex < EMBED_SERVERS.length;
      const useCamScan = !isManualPick && !fromCamFailover && isCamMovie(targetMovie);
      const targetIdx =
        typeof serverIndex === "number" &&
        serverIndex >= 0 &&
        serverIndex < EMBED_SERVERS.length
          ? serverIndex
          : 0;

      const activeKey = `movie:${targetMovie.id}`;
      if (isManualPick) {
        setCamFailoverActive(false);
        setEmbedTelemetry({
          key: activeKey,
          confirmed: false,
          exhausted: false,
          resolution: undefined,
        });
      } else if (!fromCamFailover) {
        setCamFailoverOrder(
          useCamScan
            ? getCamMainServerOrder("movie")
            : getStandardMainServerOrder("movie"),
        );
        setCamFailoverActive(true);
        setEmbedTelemetry((prev) => ({
          key: activeKey,
          confirmed: false,
          exhausted: false,
          resolution: prev.key === activeKey ? prev.resolution : undefined,
        }));
      } else {
        setEmbedTelemetry((prev) => ({
          key: activeKey,
          confirmed: false,
          exhausted: false,
          resolution: prev.key === activeKey ? prev.resolution : undefined,
        }));
      }

      setEmbedUrl(null);
      setStreamError(null);
      setStreamLoading(true);
      setStreamStatusText(
        useCamScan
          ? "Scanning main servers for best stream..."
          : `Connecting to ${EMBED_SERVERS[targetIdx] || "server"}...`,
      );

      try {
        if (useCamScan) {
          const camData = await selectBestCamEmbedServer({
            id: imdbId,
            type: "movie",
          });
          if (!camData.success || !camData.url) {
            setStreamError(
              camData.error ||
                "Server failed to load. Please try another server.",
            );
            return;
          }
          const mainOrder = Array.isArray(camData.availableServerIndices)
            ? camData.availableServerIndices.filter(
                (i) => i >= 0 && i < MAIN_EMBED_SERVER_COUNT,
              )
            : [];
          setCamFailoverOrder(
            mainOrder.length > 0 ? mainOrder : getCamMainServerOrder("movie"),
          );
          setCamFailoverActive(true);
          setSelectedServerOverride(
            typeof camData.serverIndex === "number" ? camData.serverIndex : 0,
          );
          setEmbedUrl(camData.url);
          return;
        }

        const stdOrder = getStandardMainServerOrder("movie");
        const startPos = stdOrder.indexOf(targetIdx);
        const attemptIndices =
          !isManualPick && startPos >= 0 ? stdOrder.slice(startPos) : [targetIdx];

        let lastError: string | undefined;
        for (const attemptIdx of attemptIndices) {
          setStreamStatusText(
            `Connecting to ${EMBED_SERVERS[attemptIdx] || "server"}...`,
          );
          const params = new URLSearchParams({
            id: imdbId,
            type: "movie",
            server: String(attemptIdx),
          });
          const res = await fetch(`/api/universal?${params.toString()}`);
          const data = (await res.json()) as {
            success?: boolean;
            url?: string;
            serverIndex?: number;
            error?: string;
          };

          if (res.ok && data?.success && data?.url) {
            setSelectedServerOverride(
              typeof data.serverIndex === "number" ? data.serverIndex : attemptIdx,
            );
            setEmbedUrl(data.url);
            return;
          }
          lastError = data?.error;
        }

        if (!isManualPick) {
          setEmbedTelemetry({
            key: activeKey,
            confirmed: false,
            exhausted: true,
            resolution: null,
          });
        }
        setStreamError(
          lastError || "Server failed to load. Please try another server.",
        );
      } catch {
        setStreamError("Network error while fetching embed server.");
      } finally {
        setStreamLoading(false);
        setStreamStatusText(`Connecting to ${EMBED_SERVERS[0]}...`);
      }
    },
    [],
  );

  const isMovieCam = isCamMovie(movie);

  useCamServerFailover({
    enabled: camFailoverActive,
    type: "movie",
    resetKey: `movie:${movieId}`,
    embedUrl,
    activeServerIndex: selectedServer,
    orderedServers: camFailoverOrder,
    iframeRef: embedIframeRef,
    timeoutMs: isMovieCam ? 4500 : 6000,
    onFailover: (nextIdx) => {
      if (movie) void startEmbed(movie, nextIdx, true);
    },
    onPlaybackReady: (detectedTier) => {
      setEmbedTelemetry((prev) => ({
        key: embedTelemetryKey,
        confirmed: true,
        exhausted: false,
        resolution:
          detectedTier ??
          (prev.key === embedTelemetryKey ? prev.resolution : undefined) ??
          (isMovieCam
            ? "CAM"
            : parseResolutionTier(movie?.embedded_quality) ?? "HD"),
      }));
    },
    onResolutionDetected: (tier) => {
      setEmbedTelemetry((prev) => ({
        key: embedTelemetryKey,
        confirmed: prev.key === embedTelemetryKey ? prev.confirmed : false,
        exhausted: false,
        resolution: tier,
      }));
    },
    onFailoverExhausted: () => {
      setEmbedTelemetry({
        key: embedTelemetryKey,
        confirmed: false,
        exhausted: true,
        resolution: null,
      });
    },
  });

  const handlePlay = useCallback(
    (targetMovie: Movie) => {
      void startEmbed(targetMovie);
    },
    [startEmbed],
  );

  const resolutionSources = useMemo(
    () =>
      resolveMovieResolutionSources(
        movie,
        detectedEmbedResolution !== undefined
          ? { embeddedResolution: detectedEmbedResolution }
          : undefined,
      ),
    [movie, detectedEmbedResolution],
  );
  const activeQualityLabel = resolutionSources.label;
  const activeQualityTooltip = formatResolutionTooltip(resolutionSources);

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
        quality: activeQualityLabel ?? undefined,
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
  }, [embedUrl, movie, activeQualityLabel]);

  // If user enabled Auto Play, start playing automatically once movie loads
  useEffect(() => {
    const canAutoPlay =
      !isCheckingSources && embedAvailability === "available";
    if (
      autoPlay &&
      movie &&
      canAutoPlay &&
      !autoPlayedRef.current &&
      !embedUrl &&
      !streamLoading &&
      !streamError
    ) {
      autoPlayedRef.current = true;
      handlePlay(movie);
    }
  }, [
    autoPlay,
    isCheckingSources,
    embedAvailability,
    movie,
    embedUrl,
    streamLoading,
    streamError,
    handlePlay,
  ]);

  const handleCancelStream = () => {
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

      <main className="animate-arvl-page-in relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-12 sm:pb-16">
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
            className="inline-flex items-center justify-center h-10 sm:h-[42px] px-5 sm:px-6 rounded-[var(--arvl-radius-sm)] bg-[#0A1330] hover:bg-[#3568FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent text-sm sm:text-[15px] font-semibold text-slate-100 hover:text-white transition cursor-pointer"
          >
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <WatchTutorialButton
              variant="movie"
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
            <WatchHelpButton
              variant="movie"
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
          </div>
        </div>
        {loadingMovie && !movie ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="aspect-video w-full rounded-[var(--arvl-radius-lg)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
              <div className="h-12 w-full rounded-[var(--arvl-radius-md)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
            </div>
            <div className="lg:col-span-4 xl:col-span-3 space-y-4">
              <div className="h-5 w-48 rounded arvl-shimmer" />
              <div className="h-[520px] w-full rounded-[var(--arvl-radius-lg)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
            </div>
          </div>
        ) : movieError || !movie ? (
          <div className="max-w-xl mx-auto mt-12 rounded-[var(--arvl-radius-lg)] bg-[#101424] border-[1.7px] border-[var(--arvl-outline-color)] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Movie unavailable</h1>
            <p className="mt-2 text-sm text-slate-400">
              {movieError || "We couldn't find that movie right now."}
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-sm font-semibold text-white transition"
            >
              ← Back to Home
            </Link>
          </div>
        ) : (
          <>
            {/* Main Two-Column Watch Layout (matches reference screenshot) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-stretch">
              {/* LEFT: Video Player Stage + Utility Bar */}
              <div
                className={`lg:col-span-8 xl:col-span-9 flex flex-col ${
                  focusMode ? "relative z-50" : ""
                }`}
              >
                {/* 16:9 Player Frame */}
                <div className="relative aspect-video w-full rounded-[var(--arvl-radius-lg)] overflow-hidden bg-black border-[1.7px] border-[var(--arvl-outline-color)] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
                  {embedUrl ? (
                    <>
                      <iframe
                        ref={embedIframeRef}
                        key={`${embedUrl}::${reloadNonce}`}
                        src={embedUrl}
                        title={movie.title_english}
                        className="absolute top-0 left-0 h-full w-full border-0 bg-black"
                        allowFullScreen
                        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                        scrolling="no"
                      />
                      <EmbedServerHint
                        servers={EMBED_SERVERS}
                        mainServerCount={MAIN_EMBED_SERVER_COUNT}
                        selectedServer={selectedServer}
                        disabled={streamLoading || !movie.imdb_code}
                        onReload={handleReload}
                        resumeLabel={resumeLabel}
                        embedKey={`${embedUrl}::${reloadNonce}`}
                        isCam={isMovieCam}
                        playbackConfirmed={embedPlaybackConfirmed}
                        showSwitchServerTip={embedFailoverExhausted}
                        onSelectServer={(index) => {
                          setSelectedServerOverride(index);
                          void startEmbed(movie, index);
                        }}
                      />
                    </>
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
                            sublabel={activeQualityLabel ?? undefined}
                            onCancel={handleCancelStream}
                          />
                        ) : streamError ? (
                          <div className="flex flex-col items-center gap-3 rounded-[var(--arvl-radius-lg)] bg-black/75 backdrop-blur-md border-[1.7px] border-red-500/35 px-6 py-5 max-w-md">
                            <p className="text-sm text-red-300">
                              {streamError}
                            </p>
                            <button
                              type="button"
                              onClick={() => handlePlay(movie)}
                              className="px-5 py-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-xs font-semibold text-white transition cursor-pointer"
                            >
                              Try Again
                            </button>
                          </div>
                        ) : isMovieUnavailable ? (
                          <div
                            role="status"
                            aria-live="polite"
                            className="flex flex-col items-center gap-3 rounded-[var(--arvl-radius-lg)] bg-black/75 backdrop-blur-md border-[1.7px] border-red-500/30 px-6 py-5 max-w-md shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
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
                                No embed streams are available across
                                all servers right now.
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
                            onClick={() => handlePlay(movie)}
                            className="group flex flex-col items-center gap-3 focus:outline-none cursor-pointer"
                          >
                            <span className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-[#3568FF] group-hover:bg-[#4778FF] group-hover:scale-105 text-white flex items-center justify-center shadow-[0_0_45px_rgba(53,104,255,0.65)] ring-4 ring-white/15 transition-all duration-200">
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
                        ) : activeQualityLabel ? (
                          <span
                            title={activeQualityTooltip}
                            aria-label={activeQualityTooltip}
                            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300"
                          >
                            <span>★</span>
                            <span>{activeQualityLabel}</span>
                          </span>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>

                {/* Player Utility & Server Control Bar */}
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--arvl-radius-lg)] bg-[#101424]/85 border-[1.7px] border-[var(--arvl-outline-color)] px-4 py-3">
                  <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Focus Mode */}
                    <button
                      type="button"
                      onClick={() => setFocusMode((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-xs)] border-[1.7px] text-xs font-medium transition cursor-pointer ${
                        focusMode
                          ? "border-transparent bg-[#3568FF] text-white"
                          : "border-[var(--arvl-outline-color)] bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white"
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-xs)] border-[1.7px] text-xs font-medium transition cursor-pointer ${
                        autoPlay
                          ? "border-transparent bg-[#3568FF] text-white"
                          : "border-[var(--arvl-outline-color)] bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white"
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
                    </div>

                    {/* Unavailability Notice or Embed Server Picker */}
                    {isMovieUnavailable ? (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 w-fit">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                        <span>
                          This movie is not available on any server right now.
                        </span>
                      </div>
                    ) : isCheckingSources ? (
                      <div className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-400">
                        <span className="h-3 w-3 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                        <span>Loading servers...</span>
                      </div>
                    ) : embedAvailability === "available" ? (
                      <div
                        id="embed-server-picker"
                        className="flex flex-col gap-2"
                      >
                        {(() => {
                          const list = EMBED_SERVERS.map((serverName, index) => ({
                            serverName,
                            index,
                          }));
                          const mainServers = list.filter(
                            ({ index }) => index < MAIN_EMBED_SERVER_COUNT,
                          );
                          const altServers = list.filter(
                            ({ index }) => index >= MAIN_EMBED_SERVER_COUNT,
                          );

                          const renderButton = (
                            serverName: string,
                            index: number,
                          ) => {
                            const isSelected = selectedServer === index;
                            const isMain = index < MAIN_EMBED_SERVER_COUNT;
                            return (
                              <button
                                key={serverName}
                                type="button"
                                disabled={streamLoading || !movie.imdb_code}
                                title={
                                  serverName === "Vidora"
                                    ? "Minimal ads"
                                    : !isMain
                                      ? "Alternative server (full of ads)"
                                      : "Main default server"
                                }
                                onClick={() => {
                                  setSelectedServerOverride(index);
                                  void startEmbed(movie, index);
                                }}
                                className={`px-2.5 py-1 rounded-[var(--arvl-radius-xs)] border-[1.7px] text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                  isSelected
                                    ? "border-transparent bg-[#3568FF] text-white"
                                    : isMain
                                      ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/30 hover:bg-emerald-500/25 hover:text-white"
                                      : "bg-amber-500/10 text-amber-200/90 border-amber-400/25 hover:bg-amber-500/20 hover:text-white"
                                }`}
                              >
                                {serverName}
                              </button>
                            );
                          };

                          return (
                            <>
                              {mainServers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    title="Main default working servers"
                                    className="text-[11px] text-emerald-400/90 font-medium mr-0.5 shrink-0"
                                  >
                                    Main Servers:
                                  </span>
                                  {mainServers.map(({ serverName, index }) =>
                                    renderButton(serverName, index),
                                  )}
                                </div>
                              )}
                              {altServers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    title="Alternative servers — full of ads (Vidora has minimal ads)"
                                    className="text-[11px] text-amber-400/90 font-medium mr-0.5 shrink-0"
                                  >
                                    Alternative Servers (Full of Ads):
                                  </span>
                                  {altServers.map(({ serverName, index }) =>
                                    renderButton(serverName, index),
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
                    youtubeId={movie.yt_trailer_code}
                    title={movie.title_english || movie.title || "Movie"}
                  />
                </div>
              </div>

              {/* RIGHT: Movie Info Sidebar + Share Card */}
              <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3">
                {/* Movie Details Card */}
                <div className="relative flex-1 rounded-[var(--arvl-radius-lg)] bg-[#111524] border-[1.7px] border-[var(--arvl-outline-color)] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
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

                  <div className="relative p-5 space-y-4">
                    {/* Poster + Title + Add to My List + Badges */}
                    <div className="flex gap-4">
                      <div className="shrink-0 w-24 sm:w-[104px] aspect-[2/3] rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#181E34] shadow-lg">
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
                          className={`mt-2.5 self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-sm)] text-xs font-semibold border-[1.7px] transition cursor-pointer ${
                            saved
                              ? "bg-[#3568FF] border-transparent text-white hover:bg-[#4778FF]"
                              : "bg-white/[0.06] border-[var(--arvl-outline-color)] text-slate-200 hover:bg-white/[0.12] hover:text-white"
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

                          {activeQualityLabel && (
                            <span
                              title={activeQualityTooltip}
                              aria-label={activeQualityTooltip}
                              className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-200 font-semibold leading-none"
                            >
                              {activeQualityLabel}
                            </span>
                          )}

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
                    <p className="text-[13px] sm:text-sm leading-6 text-slate-300/90 text-justify line-clamp-6">
                      {description}
                    </p>

                    {/* Structured Metadata Table */}
                    <dl className="space-y-3 border-t-[1.7px] border-[var(--arvl-outline-color)] pt-4 text-xs sm:text-[13px]">
                      {movie.genres && movie.genres.length > 0 && (
                        <div className="grid grid-cols-[84px_1fr] items-start gap-3">
                          <dt className="text-slate-500 pt-0.5">Genres</dt>
                          <dd className="flex flex-wrap gap-2">
                            {movie.genres.map((g) => (
                              <Link
                                key={g}
                                href={`/?genre=${encodeURIComponent(g)}`}
                                className="px-2.5 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.06] hover:bg-[#3568FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent text-[11px] font-medium text-slate-200 hover:text-white transition"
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
                      <div className="border-t-[1.7px] border-[var(--arvl-outline-color)] pt-4 flex items-center gap-3">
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
                            className="h-full rounded-full bg-[#3568FF]"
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
                  <div className="rounded-[var(--arvl-radius-lg)] bg-[#111524] border-[1.7px] border-[var(--arvl-outline-color)] px-3 py-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <svg
                          className="h-3.5 w-3.5 text-emerald-400"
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
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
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

                    <div className="grid grid-cols-2 gap-1.5">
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
                            className="group flex flex-col justify-between rounded-[var(--arvl-radius-xs)] bg-white/[0.05] hover:bg-emerald-500/15 border-[1.7px] border-[var(--arvl-outline-color)] hover:border-emerald-400/40 px-2.5 py-1 text-left transition"
                          >
                            <div className="flex items-center justify-between gap-1 leading-tight">
                              <span className="text-[11px] font-bold text-white group-hover:text-emerald-200">
                                {qualityLabel}
                              </span>
                              <span className="text-[9px] font-medium text-emerald-400/90 uppercase">
                                {directUrl ? ".torrent" : "Magnet"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[10px] leading-tight text-slate-400">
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
              className="mt-4"
            />
          </>
        )}
      </main>

      {/* Top-right download reminder & resolution picker modal */}
      {movie && (
        <DownloadPromptModal
          title={movie.title_english || movie.title || "Movie"}
          mediaLabel="movie"
          posterUrl={movie.medium_cover_image || movie.large_cover_image}
          options={downloadOptions}
          ready={
            !loadingMovie &&
            !isCheckingSources &&
            !isMovieUnavailable &&
            !streamLoading &&
            !embedUrl
          }
          suppressPrompt={focusMode}
          modalOpen={showDownloadModal}
          onModalOpenChange={setShowDownloadModal}
        />
      )}
    </div>
  );
}
