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
  createSeriesContinueWatchingEntry,
  selectSeriesEpisodeForResume,
} from "@/lib/continueWatchingRoutes";
import { formatBytes } from "@/lib/series";
import {
  formatResolutionTooltip,
  parseResolutionTier,
  resolveSeriesResolutionSources,
  type ResolutionTier,
} from "@/lib/mediaQuality";
import type { SourceAvailability } from "@/lib/useEmbedAvailability";
import {
  getCamMainServerOrder,
  getStandardMainServerOrder,
  isCamSeries,
  selectBestCamEmbedServer,
} from "@/lib/camServerSelection";
import { useCamServerFailover } from "@/lib/useCamServerFailover";
import { useEmbedReloadResume } from "@/lib/useEmbedReloadResume";
import { useEmbedAutoNext } from "@/lib/useEmbedAutoNext";
import type {
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
} from "@/types/series";

const AUTOPLAY_STORAGE_KEY = "arvlflix_series_autoplay";
const AUTONEXT_STORAGE_KEY = "arvlflix_series_autonext";
const MAIN_TV_EMBED_SERVER_COUNT = 4;

const TV_EMBED_SERVERS = [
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeSeason = searchParams.get("season");
  const resumeEpisode = searchParams.get("episode");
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

  const [loading, setLoading] = useState<boolean>(() => !readCachedSeries(seriesId));
  const [error, setError] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  // Streaming state
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServerOverride, setSelectedServerOverride] = useState<
    number | null
  >(null);
  const [streamStatusText, setStreamStatusText] = useState<string>(
    `Connecting to ${TV_EMBED_SERVERS[0]}...`
  );
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [camFailoverActive, setCamFailoverActive] = useState(false);
  const [camFailoverOrder, setCamFailoverOrder] = useState<readonly number[]>(
    () => getStandardMainServerOrder("tv")
  );
  const embedTelemetryKey = `series:${seriesId}:s${selectedEpisode?.season ?? 0}:e${selectedEpisode?.number ?? 0}`;
  const [embedTelemetry, setEmbedTelemetry] = useState<{
    key: string;
    confirmed: boolean;
    exhausted: boolean;
    resolution: ResolutionTier | null | undefined;
  }>({
    key: embedTelemetryKey,
    confirmed: false,
    exhausted: false,
    resolution: undefined,
  });
  const embedPlaybackConfirmed =
    embedTelemetry.key === embedTelemetryKey && embedTelemetry.confirmed;
  const embedFailoverExhausted =
    embedTelemetry.key === embedTelemetryKey && embedTelemetry.exhausted;
  const detectedEmbedResolution =
    embedTelemetry.key === embedTelemetryKey
      ? embedTelemetry.resolution
      : undefined;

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
    mediaKey: `series:${seriesId}:s${selectedEpisode?.season ?? 0}:e${selectedEpisode?.number ?? 0}`,
    embedUrl,
    iframeRef: embedIframeRef,
  });

  const resolutionSources = useMemo(
    () =>
      resolveSeriesResolutionSources(show, {
        torrents: selectedEpisode?.torrents,
        ...(detectedEmbedResolution !== undefined
          ? { embeddedResolution: detectedEmbedResolution }
          : {}),
      }),
    [show, selectedEpisode?.torrents, detectedEmbedResolution]
  );
  const activeQualityLabel = resolutionSources.label;
  const activeQualityTooltip = formatResolutionTooltip(resolutionSources);

  const saveContinueWatching = useCallback(
    (currentTime: number, duration: number) => {
      if (!show || !selectedEpisode) return;
      upsertContinueWatching(
        createSeriesContinueWatchingEntry(
          show,
          selectedEpisode,
          currentTime,
          duration,
          activeQualityLabel
        )
      );
    },
    [activeQualityLabel, selectedEpisode, show]
  );

  const embedAvailability: SourceAvailability =
    show?.imdb_id && selectedEpisode
      ? "available"
      : detailsLoading
        ? "loading"
        : "unavailable";

  const hasAnyAvailableSource = embedAvailability === "available";
  const isCheckingSources = embedAvailability === "loading";
  const isEpisodeUnavailable = embedAvailability === "unavailable";

  const selectedServer = selectedServerOverride ?? 0;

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

        const selectedResumeEpisode = selectSeriesEpisodeForResume(
          eps,
          resumeSeason,
          resumeEpisode
        );
        if (selectedResumeEpisode) {
          setSelectedSeason(selectedResumeEpisode.season);
          setSelectedEpisode(selectedResumeEpisode);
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
    };
  }, [resumeEpisode, resumeSeason, seriesId]);

  useEffect(() => {
    if (!embedUrl || !show || !selectedEpisode) return;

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
  }, [embedUrl, saveContinueWatching, selectedEpisode, show]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const seasonEpisodes = useMemo(
    () => episodes.filter((ep) => ep.season === selectedSeason),
    [episodes, selectedSeason]
  );

  const startEpisodeEmbed = useCallback(
    async (episode: SeriesEpisode, serverIndex?: number, fromCamFailover = false) => {
      const imdbId = show?.imdb_id;
      if (!imdbId) {
        setStreamError(
          "Embed playback is unavailable for this series (no IMDb ID)."
        );
        return;
      }

      const isManualPick =
        !fromCamFailover &&
        typeof serverIndex === "number" &&
        serverIndex >= 0 &&
        serverIndex < TV_EMBED_SERVERS.length;
      const useCamScan = !isManualPick && !fromCamFailover && isCamSeries(show);
      const targetIdx =
        typeof serverIndex === "number" &&
        serverIndex >= 0 &&
        serverIndex < TV_EMBED_SERVERS.length
          ? serverIndex
          : 0;

      const epKey = `series:${seriesId}:s${episode.season}:e${episode.number}`;
      if (isManualPick) {
        setCamFailoverActive(false);
        setEmbedTelemetry({
          key: epKey,
          confirmed: false,
          exhausted: false,
          resolution: undefined,
        });
      } else if (!fromCamFailover) {
        setCamFailoverOrder(
          useCamScan
            ? getCamMainServerOrder("tv")
            : getStandardMainServerOrder("tv")
        );
        setCamFailoverActive(true);
        setEmbedTelemetry((prev) => ({
          key: epKey,
          confirmed: false,
          exhausted: false,
          resolution: prev.key === epKey ? prev.resolution : undefined,
        }));
      } else {
        setEmbedTelemetry((prev) => ({
          key: epKey,
          confirmed: false,
          exhausted: false,
          resolution: prev.key === epKey ? prev.resolution : undefined,
        }));
      }

      setSelectedEpisode(episode);
      setEmbedUrl(null);
      setStreamError(null);
      setStreamLoading(true);
      setStreamStatusText(
        useCamScan
          ? "Scanning main servers for best stream..."
          : `Connecting to ${TV_EMBED_SERVERS[targetIdx] || "server"}...`
      );

      try {
        if (useCamScan) {
          const camData = await selectBestCamEmbedServer({
            id: imdbId,
            type: "tv",
            season: episode.season,
            episode: episode.number,
          });
          if (!camData.success || !camData.url) {
            setStreamError(
              camData.error || "Embed server failed. Please try another server."
            );
            return;
          }
          const mainOrder = Array.isArray(camData.availableServerIndices)
            ? camData.availableServerIndices.filter(
                (i) => i >= 0 && i < MAIN_TV_EMBED_SERVER_COUNT
              )
            : [];
          setCamFailoverOrder(
            mainOrder.length > 0 ? mainOrder : getCamMainServerOrder("tv")
          );
          setCamFailoverActive(true);
          setSelectedServerOverride(
            typeof camData.serverIndex === "number" ? camData.serverIndex : 0
          );
          setEmbedUrl(camData.url);
          return;
        }

        const stdOrder = getStandardMainServerOrder("tv");
        const startPos = stdOrder.indexOf(targetIdx);
        const attemptIndices =
          !isManualPick && startPos >= 0 ? stdOrder.slice(startPos) : [targetIdx];

        let lastError: string | undefined;
        for (const attemptIdx of attemptIndices) {
          setStreamStatusText(
            `Connecting to ${TV_EMBED_SERVERS[attemptIdx] || "server"}...`
          );
          const params = new URLSearchParams({
            id: imdbId,
            type: "tv",
            season: String(episode.season),
            episode: String(episode.number),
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
              typeof data.serverIndex === "number" ? data.serverIndex : attemptIdx
            );
            setEmbedUrl(data.url);
            return;
          }
          lastError = data?.error;
        }

        if (!isManualPick) {
          setEmbedTelemetry({
            key: epKey,
            confirmed: false,
            exhausted: true,
            resolution: null,
          });
        }
        setStreamError(
          lastError || "Embed server failed. Please try another server."
        );
      } catch {
        setStreamError("Network error while fetching embed server.");
      } finally {
        setStreamLoading(false);
        setStreamStatusText(`Connecting to ${TV_EMBED_SERVERS[0]}...`);
      }
    },
    [seriesId, show]
  );

  const isSeriesCam = isCamSeries(show);

  useCamServerFailover({
    enabled: camFailoverActive,
    type: "tv",
    resetKey: embedTelemetryKey,
    embedUrl,
    activeServerIndex: selectedServer,
    orderedServers: camFailoverOrder,
    iframeRef: embedIframeRef,
    timeoutMs: isSeriesCam ? 4500 : 6000,
    onFailover: (nextIdx) => {
      if (selectedEpisode) void startEpisodeEmbed(selectedEpisode, nextIdx, true);
    },
    onPlaybackReady: (detectedTier) => {
      setEmbedTelemetry((prev) => ({
        key: embedTelemetryKey,
        confirmed: true,
        exhausted: false,
        resolution:
          detectedTier ??
          (prev.key === embedTelemetryKey ? prev.resolution : undefined) ??
          (isSeriesCam
            ? "CAM"
            : parseResolutionTier(show?.embedded_quality) ?? "HD"),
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

  const handlePlayEpisode = useCallback(
    (episode: SeriesEpisode) => {
      if (embedAvailability === "available") {
        void startEpisodeEmbed(episode);
      }
    },
    [embedAvailability, startEpisodeEmbed]
  );

  const downloadOptions = useMemo<DownloadableOption[]>(() => {
    if (!selectedEpisode?.torrents?.length) return [];
    return selectedEpisode.torrents
      .filter((t) => Boolean(t.magnet_url))
      .map((t) => ({
        key: `${t.hash || t.id}-${t.quality || ""}`,
        quality: t.quality || "HD",
        size: t.size_bytes ? formatBytes(t.size_bytes) : undefined,
        seeds: t.seeds,
        title: t.title,
        magnetUrl: t.magnet_url,
      }));
  }, [selectedEpisode]);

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

  const nextEpisode = useMemo<SeriesEpisode | null>(() => {
    if (!selectedEpisode || episodes.length === 0) return null;
    const ordered = [...episodes].sort(
      (a, b) => a.season - b.season || a.number - b.number
    );
    const idx = ordered.findIndex(
      (ep) =>
        ep.season === selectedEpisode.season &&
        ep.number === selectedEpisode.number
    );
    return idx >= 0 && idx + 1 < ordered.length ? ordered[idx + 1] : null;
  }, [episodes, selectedEpisode]);

  const handlePlayNextEpisode = useCallback(() => {
    if (!nextEpisode) return;
    if (nextEpisode.season !== selectedSeason) {
      setSelectedSeason(nextEpisode.season);
    }
    setSelectedEpisode(nextEpisode);
    setStreamError(null);
    void startEpisodeEmbed(nextEpisode, selectedServer);
  }, [nextEpisode, selectedSeason, selectedServer, startEpisodeEmbed]);

  const {
    secondsLeft: autoNextSeconds,
    cancelCountdown: cancelAutoNext,
    triggerNow: playNextNow,
  } = useEmbedAutoNext({
    enabled: autoNext,
    active: Boolean(embedUrl),
    hasNext: Boolean(nextEpisode),
    resetKey: `${selectedEpisode?.season ?? 0}:${selectedEpisode?.number ?? 0}:${embedUrl ?? ""}`,
    onAdvance: handlePlayNextEpisode,
  });

  useEffect(() => {
    if (
      !autoPlay ||
      !selectedEpisode ||
      embedUrl ||
      streamLoading ||
      streamError ||
      isEpisodeUnavailable ||
      isCheckingSources
    ) {
      return;
    }

    const epKey = `${selectedEpisode.season}:${selectedEpisode.number}`;
    if (autoPlayedEpRef.current === epKey) return;

    if (embedAvailability === "available") {
      autoPlayedEpRef.current = epKey;
      const timer = window.setTimeout(() => {
        void startEpisodeEmbed(selectedEpisode);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [
    autoPlay,
    selectedEpisode,
    embedAvailability,
    isEpisodeUnavailable,
    isCheckingSources,
    embedUrl,
    streamLoading,
    streamError,
    startEpisodeEmbed,
  ]);

  const handleSelectEpisode = (ep: SeriesEpisode) => {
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
      // ignore clipboard errors
    }
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies" || tab === "series" || tab === "anime" || tab === "sports")
      router.push(`/${tab}`);
    else router.push(`/?tab=${tab}`);
  };

  const backdropUrl =
    selectedEpisode?.image || show?.backdrop || show?.poster || "";
  const ratingPct = show?.rating
    ? Math.min(100, Math.max(0, (show.rating / 10) * 100))
    : 0;
  const epCode = selectedEpisode
    ? `S${String(selectedEpisode.season).padStart(2, "0")}E${String(selectedEpisode.number).padStart(2, "0")}`
    : "";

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
          activeTab="series"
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
                router.push("/series");
              }
            }}
            className="inline-flex items-center justify-center h-10 sm:h-[42px] px-5 sm:px-6 rounded-[var(--arvl-radius-sm)] bg-[#0A1330] hover:bg-[#3568FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent text-sm sm:text-[15px] font-semibold text-slate-100 hover:text-white transition cursor-pointer"
          >
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <WatchTutorialButton
              variant="series"
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
            <WatchHelpButton
              variant="series"
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
            />
          </div>
        </div>
        {loading && !show ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 xl:col-span-9 space-y-4">
              <div className="aspect-video w-full rounded-[var(--arvl-radius-lg)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
              <div className="h-44 w-full rounded-[var(--arvl-radius-lg)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
            </div>
            <div className="lg:col-span-4 xl:col-span-3 space-y-4">
              <div className="h-5 w-48 rounded arvl-shimmer" />
              <div className="h-[520px] w-full rounded-[var(--arvl-radius-lg)] arvl-shimmer border-[1.7px] border-[var(--arvl-outline-color)]" />
            </div>
          </div>
        ) : error || !show ? (
          <div className="max-w-xl mx-auto mt-12 rounded-[var(--arvl-radius-lg)] bg-[#101424] border-[1.7px] border-[var(--arvl-outline-color)] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Series unavailable</h1>
            <p className="mt-2 text-sm text-slate-400">
              {error || "We couldn't find that series right now."}
            </p>
            <Link
              href="/?tab=series"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-sm font-semibold text-white transition"
            >
              ← Back to Series
            </Link>
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Player Stage + Utility Bar + Season/Episode Selector */}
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
                      title={`${show.name} ${epCode}`}
                      className="absolute top-0 left-0 h-full w-full border-0 bg-black"
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      scrolling="no"
                    />
                    <EmbedServerHint
                      servers={TV_EMBED_SERVERS}
                      mainServerCount={MAIN_TV_EMBED_SERVER_COUNT}
                      selectedServer={selectedServer}
                      disabled={streamLoading || !show.imdb_id}
                      onReload={handleReload}
                      resumeLabel={resumeLabel}
                      embedKey={`${embedUrl}::${reloadNonce}`}
                      isCam={isSeriesCam}
                      playbackConfirmed={embedPlaybackConfirmed}
                      showSwitchServerTip={embedFailoverExhausted}
                      onSelectServer={(index) => {
                        setSelectedServerOverride(index);
                        if (selectedEpisode) {
                          void startEpisodeEmbed(selectedEpisode, index);
                        }
                      }}
                    />
                    {autoNextSeconds !== null && nextEpisode && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute bottom-3 right-3 z-30 flex items-center gap-3 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B1226]/95 px-3.5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.8)] backdrop-blur-md"
                      >
                        <div className="min-w-0 text-left">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8AB4FF]">
                            Up Next in {autoNextSeconds}s
                          </p>
                          <p className="truncate text-xs font-semibold text-white max-w-[180px]">
                            S{String(nextEpisode.season).padStart(2, "0")}E
                            {String(nextEpisode.number).padStart(2, "0")}:{" "}
                            {nextEpisode.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={playNextNow}
                            className="rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] px-2.5 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                          >
                            Play Now
                          </button>
                          <button
                            type="button"
                            onClick={cancelAutoNext}
                            className="rounded-[var(--arvl-radius-xs)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] hover:bg-white/[0.12] px-2 py-1 text-[11px] font-medium text-slate-300 transition cursor-pointer"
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
                        alt={show.name}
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
                        <div className="rounded-[var(--arvl-radius-lg)] bg-black/75 backdrop-blur-md border-[1.7px] border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{detailsError}</p>
                          <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="mt-3 px-5 py-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-xs font-semibold text-white transition cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      ) : streamLoading ? (
                        <StreamLoader
                          label={streamStatusText}
                          sublabel={activeQualityLabel ?? undefined}
                          onCancel={handleCancelStream}
                        />
                      ) : streamError ? (
                        <div className="flex flex-col items-center gap-3 rounded-[var(--arvl-radius-lg)] bg-black/75 backdrop-blur-md border-[1.7px] border-red-500/35 px-6 py-5 max-w-md">
                          <p className="text-sm text-red-300">{streamError}</p>
                          {selectedEpisode && (
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handlePlayEpisode(selectedEpisode)}
                                className="px-5 py-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-xs font-semibold text-white transition cursor-pointer"
                              >
                                Try Again
                              </button>
                            </div>
                          )}
                        </div>
                      ) : isEpisodeUnavailable ? (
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
                              This episode is not available
                            </p>
                            <p className="text-xs leading-relaxed text-slate-300/90">
                              No embed streams are available for{" "}
                              {epCode} across all servers right now.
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
                          onClick={() => {
                            if (selectedEpisode) {
                              handlePlayEpisode(selectedEpisode);
                            }
                          }}
                          disabled={!selectedEpisode || !hasAnyAvailableSource}
                          className="group flex flex-col items-center gap-3 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                            {selectedEpisode ? `PLAY ${epCode}` : "SELECT AN EPISODE"}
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
                      {isEpisodeUnavailable ? (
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

              {/* Control & Server Bar */}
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

                    {/* Auto Next Toggle */}
                    <button
                      type="button"
                      onClick={handleToggleAutoNext}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-xs)] border-[1.7px] text-xs font-medium transition cursor-pointer ${
                        autoNext
                          ? "border-transparent bg-emerald-500/20 text-emerald-200"
                          : "border-[var(--arvl-outline-color)] bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white"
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

                    {/* Quick Next Episode button */}
                    {nextEpisode && (
                      <button
                        type="button"
                        disabled={streamLoading}
                        onClick={handlePlayNextEpisode}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[var(--arvl-radius-xs)] text-xs font-semibold bg-[#0A1330] text-[#9AB8FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent hover:bg-[#3568FF] hover:text-white transition cursor-pointer disabled:opacity-50"
                      >
                        <span>
                          Next: S{String(nextEpisode.season).padStart(2, "0")}E
                          {String(nextEpisode.number).padStart(2, "0")}
                        </span>
                        <span aria-hidden="true">&rarr;</span>
                      </button>
                    )}
                  </div>

                  {/* Unavailability Notice or Embed Server Picker */}
                  {isEpisodeUnavailable ? (
                    <div className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 w-fit">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                      <span>
                        This episode is not available on any server right now.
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
                        const list = TV_EMBED_SERVERS.map((serverName, index) => ({
                          serverName,
                          index,
                        }));
                        const mainServers = list.filter(
                          ({ index }) => index < MAIN_TV_EMBED_SERVER_COUNT
                        );
                        const altServers = list.filter(
                          ({ index }) => index >= MAIN_TV_EMBED_SERVER_COUNT
                        );

                        const renderButton = (
                          serverName: string,
                          index: number
                        ) => {
                          const isSelected = selectedServer === index;
                          const isMain = index < MAIN_TV_EMBED_SERVER_COUNT;
                          return (
                            <button
                              key={serverName}
                              type="button"
                              disabled={streamLoading || !show.imdb_id}
                              title={
                                serverName === "Vidora"
                                  ? "Minimal ads"
                                  : !isMain
                                    ? "Alternative server (full of ads)"
                                    : "Main default server"
                              }
                              onClick={() => {
                                setSelectedServerOverride(index);
                                if (selectedEpisode) {
                                  void startEpisodeEmbed(selectedEpisode, index);
                                }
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
                                  renderButton(serverName, index)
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

                {/* Watch Trailer button — hidden when no trailer ID is available */}
                <TrailerButton youtubeId={null} title={show.name} />
              </div>

              {/* Seasons & Episodes Picker */}
              {seasons.length > 0 && (
                <section className="mt-6 rounded-[var(--arvl-radius-lg)] bg-[#101424]/90 border-[1.7px] border-[var(--arvl-outline-color)] p-4 sm:p-5">
                  {/* Clear Season Selection Header */}
                  <div className="flex flex-col gap-3 pb-4 mb-4 border-b-[1.7px] border-[var(--arvl-outline-color)]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-tag)] bg-[#3568FF]/15 border-[1.7px] border-[var(--arvl-outline-color)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9AB8FF]">
                          Seasons
                        </span>
                        <h2 className="text-base sm:text-lg font-bold text-white">
                          Season {selectedSeason}
                        </h2>
                        <span className="text-xs text-slate-400">
                          · {seasonEpisodes.length}{" "}
                          {seasonEpisodes.length === 1 ? "Episode" : "Episodes"}
                        </span>
                      </div>
                    </div>

                    {/* Horizontal Season Tabs */}
                    <div
                      role="tablist"
                      aria-label="Select season"
                      className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5"
                    >
                      {seasons.map((s) => {
                        const active = s === selectedSeason;
                        const count = episodes.filter((ep) => ep.season === s).length;
                        return (
                          <button
                            key={s}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setSelectedSeason(s)}
                            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--arvl-radius-sm)] text-xs font-semibold border-[1.7px] transition cursor-pointer ${
                              active
                                ? "bg-[#3568FF] border-transparent text-white"
                                : "bg-white/[0.04] border-[var(--arvl-outline-color)] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                            }`}
                          >
                            <span>Season {s}</span>
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-white/[0.08] text-slate-400"
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Episodes
                    </h3>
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
                          className={`text-left rounded-[var(--arvl-radius-xs)] p-3 border-[1.7px] transition cursor-pointer ${
                            isCurrent
                              ? "bg-[#3568FF] border-transparent text-white"
                              : "bg-white/[0.03] border-[var(--arvl-outline-color)] hover:bg-white/[0.07] text-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold ${isCurrent ? "text-white" : "text-[#9AB5FF]"}`}>
                              E{String(ep.number).padStart(2, "0")}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                isCurrent
                                  ? "bg-white/20 text-white"
                                  : playable
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    : "bg-white/[0.05] text-slate-400 border border-white/[0.08]"
                              }`}
                            >
                              {playable
                                ? `${ep.torrents[0].quality} · ${ep.torrents[0].seeds} seeds`
                                : "On demand"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm font-semibold line-clamp-1">
                            {ep.name}
                          </p>
                          {ep.airdate && (
                            <p className={`mt-0.5 text-[11px] ${isCurrent ? "text-white/80" : "text-slate-400"}`}>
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
              <div className="relative rounded-[var(--arvl-radius-lg)] bg-[#111524] border-[1.7px] border-[var(--arvl-outline-color)] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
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

                <div className="relative p-5 sm:p-6 space-y-6">
                  <div className="flex gap-4">
                    <div className="shrink-0 w-24 sm:w-[104px] aspect-[2/3] rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#181E34] shadow-lg">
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

                      <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px]">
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

                        {activeQualityLabel && (
                          <span
                            title={activeQualityTooltip}
                            aria-label={activeQualityTooltip}
                            className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-slate-200 font-semibold leading-none"
                          >
                            {activeQualityLabel}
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

                  <p className="text-[13px] sm:text-sm leading-6 text-slate-300/90 text-justify line-clamp-6">
                    {show.summary}
                  </p>

                  <dl className="space-y-3.5 border-t-[1.7px] border-[var(--arvl-outline-color)] pt-5 text-xs sm:text-[13px]">
                    {show.genres.length > 0 && (
                      <div className="grid grid-cols-[84px_1fr] items-start gap-3">
                        <dt className="text-slate-500 pt-0.5">Genres</dt>
                        <dd className="flex flex-wrap gap-2">
                          {show.genres.map((g) => (
                            <span
                              key={g}
                              className="px-2.5 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.06] border-[1.7px] border-[var(--arvl-outline-color)] text-[11px] font-medium text-slate-200"
                            >
                              {g}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}

                    {show.language && (
                      <div className="grid grid-cols-[84px_1fr] gap-3">
                        <dt className="text-slate-500">Language</dt>
                        <dd className="text-slate-200 font-medium">
                          {show.language}
                        </dd>
                      </div>
                    )}

                    {show.network && (
                      <div className="grid grid-cols-[84px_1fr] gap-3">
                        <dt className="text-slate-500">Network</dt>
                        <dd className="text-slate-200 font-medium">
                          {show.network}
                        </dd>
                      </div>
                    )}

                    {show.cast && show.cast.length > 0 && (
                      <div className="grid grid-cols-[84px_1fr] gap-3">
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
                    <div className="border-t-[1.7px] border-[var(--arvl-outline-color)] pt-4 flex items-center gap-3">
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-amber-400 text-sm">★</span>
                        <span className="text-sm font-bold text-white">
                          {show.rating.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-slate-500">/10</span>
                      </div>

                      <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3568FF]"
                          style={{ width: `${ratingPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-[var(--arvl-radius-lg)] bg-[#111524] border-[1.7px] border-[var(--arvl-outline-color)] p-4 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  Share this series and let others know!
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--arvl-radius-sm)] bg-white/[0.07] hover:bg-[#3568FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span>{copied ? "Link Copied!" : "Copy Link"}</span>
                  </button>

                  {show.imdb_id && (
                    <a
                      href={`https://www.imdb.com/title/${show.imdb_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--arvl-radius-sm)] bg-amber-400/15 hover:bg-amber-400/25 border-[1.7px] border-amber-400/35 text-xs font-semibold text-amber-300 transition"
                    >
                      <span>IMDb Page</span>
                    </a>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* Related Series (Most Popular + Latest Releases) */}
          <RelatedTitles
            type="series"
            currentId={show.id}
            currentImdbCode={show.imdb_id}
            genres={show.genres}
          />
          </>
        )}
      </main>

      {/* Top-right download reminder & resolution picker modal */}
      {show && selectedEpisode && (
        <DownloadPromptModal
          title={`${show.name} · ${epCode}`}
          mediaLabel="episode"
          posterUrl={show.poster}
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
