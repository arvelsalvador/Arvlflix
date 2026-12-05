"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import ResolutionPickerModal, {
  EMBED_RESOLUTION_OPTIONS,
  buildTorrentResolutionOptions,
  type ResolutionOption,
} from "@/components/ResolutionPickerModal";
import StreamLoader from "@/components/StreamLoader";
import EnhancedVideoPlayer from "@/components/EnhancedVideoPlayer";
import SubtitleControls from "@/components/SubtitleControls";
import TrailerButton from "@/components/TrailerButton";
import RelatedTitles from "@/components/RelatedTitles";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import EmbedShieldNotice, {
  EMBED_SANDBOX,
  usePopupShield,
} from "@/components/EmbedShieldNotice";
import WatchHelpButton from "@/components/WatchHelpButton";
import { useMyList } from "@/lib/myList";
import { upsertContinueWatching } from "@/lib/continueWatching";
import {
  createSeriesContinueWatchingEntry,
  selectSeriesEpisodeForResume,
} from "@/lib/continueWatchingRoutes";
import { useSubtitles } from "@/lib/useSubtitles";
import { formatSpeed } from "@/lib/torrent";
import { formatBytes, scoreSeriesTorrent } from "@/lib/series";
import {
  useEmbedAvailability,
  type SourceAvailability,
} from "@/lib/useEmbedAvailability";
import { resolveBackendUrl } from "@/lib/backend";
import { LOW_END_STATS_POLL_MS, useLowEndMode } from "@/lib/lowEndMode";
import type { StreamStats } from "@/types/movie";
import type {
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
  SeriesTorrent,
} from "@/types/series";

const AUTOPLAY_STORAGE_KEY = "arvlflix_series_autoplay";
const PREFERRED_MODE_STORAGE_KEY = "arvlflix_preferred_watch_mode";
const MAIN_TV_EMBED_SERVER_COUNT = 3;

const TV_EMBED_SERVERS = [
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
  const { lowEndMode } = useLowEndMode();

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
  const [torrentProbeDone, setTorrentProbeDone] = useState<Set<string>>(
    () => new Set()
  );
  const sourcesTriedRef = useRef<Set<string>>(new Set());

  // Streaming state
  const [playerMode, setPlayerMode] = useState<"embed" | "torrent">("torrent");
  const { popupShield, togglePopupShield } = usePopupShield();
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServerOverride, setSelectedServerOverride] = useState<
    number | null
  >(null);
  const [streamStatusText, setStreamStatusText] = useState<string>(
    "Connecting to peers & preparing stream..."
  );
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [infoHash, setInfoHash] = useState<string | null>(null);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [focusMode, setFocusMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(AUTOPLAY_STORAGE_KEY) === "true";
  });
  const [showModeModal, setShowModeModal] = useState(false);
  const [resolutionModalMode, setResolutionModalMode] = useState<
    "torrent" | "embed" | null
  >(null);
  const [rememberChoice, setRememberChoice] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(PREFERRED_MODE_STORAGE_KEY);
    return saved === "torrent" || saved === "embed";
  });
  const [copied, setCopied] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const prefetchedKeyRef = useRef<string | null>(null);
  const autoPlayedEpRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const saveContinueWatching = useCallback(
    (currentTime: number, duration: number) => {
      if (!show || !selectedEpisode) return;
      upsertContinueWatching(
        createSeriesContinueWatchingEntry(
          show,
          selectedEpisode,
          currentTime,
          duration
        )
      );
    },
    [selectedEpisode, show]
  );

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
    scopeKey: `series:${seriesId}:${selectedEpisode?.season ?? 0}:${selectedEpisode?.number ?? 0}`,
    imdbCode: show?.imdb_id,
    season: selectedEpisode?.season ?? null,
    episode: selectedEpisode?.number ?? null,
    releaseHint: selectedTorrent?.title || selectedTorrent?.quality || "",
    videoRef,
    streamUrl,
  });

  // Pre-flight source availability (mirrors the movie watch page).
  const episodeKey = selectedEpisode
    ? `${selectedEpisode.season}:${selectedEpisode.number}`
    : "";
  const embed = useEmbedAvailability({
    id: show?.imdb_id,
    type: "tv",
    season: selectedEpisode?.season ?? null,
    episode: selectedEpisode?.number ?? null,
    detailsLoading,
  });

  const hasTorrents = Boolean(
    selectedEpisode && selectedEpisode.torrents.length > 0
  );
  const episodeBestSeeds = selectedEpisode
    ? selectedEpisode.torrents.reduce(
        (max, t) => Math.max(max, t.seeds ?? 0),
        0
      )
    : 0;
  const needsTorrentProbe = Boolean(
    selectedEpisode &&
      show?.imdb_id &&
      !(selectedEpisode.torrents.length >= 3 && episodeBestSeeds >= 25) &&
      !torrentProbeDone.has(episodeKey)
  );
  const torrentAvailability: SourceAvailability = hasTorrents
    ? "available"
    : detailsLoading || sourcesLoading || needsTorrentProbe
      ? "loading"
      : "unavailable";
  const embedAvailability: SourceAvailability = embed.availability;

  const hasAnyAvailableSource =
    torrentAvailability === "available" || embedAvailability === "available";
  const isCheckingSources =
    torrentAvailability === "loading" || embedAvailability === "loading";
  const isEpisodeUnavailable =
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

  const selectedServer = selectedServerOverride ?? embed.defaultServerIndex;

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
          setSelectedTorrent(selectedResumeEpisode.torrents[0] ?? null);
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

  // Torrent sources are looked up per-episode when none or only low-seed sources came with the details.
  useEffect(() => {
    if (!selectedEpisode || !show?.imdb_id) return;
    const bestSeeds = selectedEpisode.torrents.reduce(
      (max, t) => Math.max(max, t.seeds ?? 0),
      0
    );
    if (selectedEpisode.torrents.length >= 3 && bestSeeds >= 25) return;

    const key = `${selectedEpisode.season}:${selectedEpisode.number}`;
    const triedSet = sourcesTriedRef.current;
    if (triedSet.has(key)) return;
    triedSet.add(key);

    let active = true;
    let finished = false;
    const imdb = show.imdb_id;
    const showTitle = show.name || "";
    const { season, number } = selectedEpisode;
    setSourcesLoading(true);
    fetch(
      `/api/series/${encodeURIComponent(seriesId)}/torrents?imdb=${encodeURIComponent(imdb)}&season=${season}&episode=${number}&title=${encodeURIComponent(showTitle)}`
    )
      .then((r) => r.json())
      .then((data: { torrents?: SeriesTorrent[] }) => {
        if (!active) return;
        const found = Array.isArray(data.torrents) ? data.torrents : [];
        if (found.length === 0) return;

        const mergeTorrents = (existing: SeriesTorrent[]) => {
          const byHash = new Map<string, SeriesTorrent>();
          for (const t of [...found, ...existing]) {
            const hashKey = (t.hash || "").toLowerCase();
            if (!hashKey) continue;
            const prev = byHash.get(hashKey);
            if (
              !prev ||
              (t.seeds ?? 0) > (prev.seeds ?? 0) ||
              (prev.fileIdx === undefined && t.fileIdx !== undefined)
            ) {
              byHash.set(hashKey, {
                ...prev,
                ...t,
                fileIdx: t.fileIdx ?? prev?.fileIdx,
              });
            }
          }
          return Array.from(byHash.values()).sort(
            (a, b) => scoreSeriesTorrent(b) - scoreSeriesTorrent(a)
          );
        };

        setEpisodes((prev) =>
          prev.map((e) =>
            e.season === season && e.number === number
              ? { ...e, torrents: mergeTorrents(e.torrents) }
              : e
          )
        );
        setSelectedEpisode((cur) =>
          cur && cur.season === season && cur.number === number
            ? { ...cur, torrents: mergeTorrents(cur.torrents) }
            : cur
        );
        setSelectedTorrent((cur) => {
          const merged = mergeTorrents(cur ? [cur] : []);
          if (
            !cur ||
            scoreSeriesTorrent(merged[0] ?? cur) > scoreSeriesTorrent(cur)
          ) {
            return merged[0] ?? cur;
          }
          return cur;
        });
      })
      .catch(() => {})
      .finally(() => {
        finished = true;
        if (active) setSourcesLoading(false);
        setTorrentProbeDone((prev) => {
          if (prev.has(key)) return prev;
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      });
    return () => {
      active = false;
      setSourcesLoading(false);
      if (!finished) {
        triedSet.delete(key);
      }
    };
  }, [selectedEpisode, show?.imdb_id, show?.name, seriesId]);

  // Pre-warm the selected episode torrent in the background when in torrent mode
  // so peers connect and the opening pieces arrive before Play even completes.
  useEffect(() => {
    if (
      (effectivePlayerMode !== "torrent" && resolutionModalMode !== "torrent") ||
      !selectedEpisode ||
      !selectedTorrent ||
      streamUrl ||
      streamLoading ||
      autoPlay
    ) {
      return;
    }
    const key = `${selectedTorrent.hash}:${selectedEpisode.season}:${selectedEpisode.number}`;
    if (!selectedTorrent.hash || prefetchedKeyRef.current === key) return;
    prefetchedKeyRef.current = key;

    const controller = new AbortController();
    fetch(resolveBackendUrl("/api/prefetch"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        magnetLink: selectedTorrent.magnet_url,
        seasonNumber: selectedEpisode.season,
        episodeNumber: selectedEpisode.number,
        fileIndex: selectedTorrent.fileIdx,
      }),
      signal: controller.signal,
    }).catch(() => {
      // Silent best-effort prefetch
    });

    return () => controller.abort();
  }, [
    effectivePlayerMode,
    resolutionModalMode,
    selectedEpisode,
    selectedTorrent,
    streamUrl,
    streamLoading,
    autoPlay,
  ]);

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
    const interval = setInterval(fetchStats, lowEndMode ? LOW_END_STATS_POLL_MS : 1500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [infoHash, lowEndMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
        setShowModeModal(false);
        setResolutionModalMode(null);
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
    async (episode: SeriesEpisode, serverIndex?: number) => {
      const imdbId = show?.imdb_id;
      if (!imdbId) {
        setStreamError(
          "Embed playback is unavailable for this series (no IMDb ID). Try Torrent mode."
        );
        return;
      }

      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setSelectedEpisode(episode);
      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setEmbedUrl(null);
      setStreamError(null);
      setStreamLoading(true);
      setStreamStatusText(
        typeof serverIndex === "number"
          ? `Connecting to ${TV_EMBED_SERVERS[serverIndex] || "server"}...`
          : "Finding fastest available server..."
      );

      try {
        const params = new URLSearchParams({
          id: imdbId,
          type: "tv",
          season: String(episode.season),
          episode: String(episode.number),
        });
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
            data?.error || "Embed server failed. Try another server or Torrent mode."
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
    [show?.imdb_id]
  );

  const startEpisodeStream = useCallback(
    async (episode: SeriesEpisode, preferredTorrent?: SeriesTorrent) => {
      const firstTorrent = preferredTorrent ?? episode.torrents[0] ?? null;
      const epTag = `S${String(episode.season).padStart(2, "0")}E${String(episode.number).padStart(2, "0")}`;
      if (!firstTorrent) {
        setStreamError(
          `No torrent source is currently available for ${epTag}.`
        );
        return;
      }

      const candidates: SeriesTorrent[] = [
        firstTorrent,
        ...episode.torrents.filter((t) => t.hash !== firstTorrent.hash),
      ].slice(0, 3);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setSelectedEpisode(episode);
      setEmbedUrl(null);
      setStreamUrl(null);
      setInfoHash(null);
      setStreamStats(null);
      setStreamError(null);
      setStreamLoading(true);

      let lastErr = `Timed out finding active peers for ${epTag}.`;

      try {
        for (let i = 0; i < candidates.length; i++) {
          const candidate = candidates[i];
          const prev = i > 0 ? candidates[i - 1] : null;
          setSelectedTorrent(candidate);
          setStreamStatusText(
            prev
              ? `No active peers for ${prev.quality} — trying ${candidate.quality} (${candidate.seeds} seeds)...`
              : `Connecting to peers & preparing ${epTag}...`
          );

          const res = await fetch(resolveBackendUrl("/api/stream"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              magnetLink: candidate.magnet_url,
              seasonNumber: episode.season,
              episodeNumber: episode.number,
              fileIndex: candidate.fileIdx,
            }),
            signal: controller.signal,
          });

          let data: {
            streamUrl?: string;
            infoHash?: string;
            subtitles?: Parameters<typeof setTorrentSubtitles>[0];
            error?: string;
          } | null = null;
          try {
            data = await res.json();
          } catch {
            // Non-JSON response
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
                : []
            );
            return;
          }

          if (!data && res.status >= 500) {
            setStreamError(
              "The streaming server is temporarily unavailable. Please try again in a moment or switch to Embed mode."
            );
            return;
          }

          lastErr = data?.error || lastErr;
        }

        setStreamError(lastErr);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStreamError(
          "Could not reach the streaming server. Please check your connection and try again."
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamLoading(false);
        }
      }
    },
    [setTorrentSubtitles]
  );

  const handlePlayEpisode = useCallback(
    (episode: SeriesEpisode) => {
      if (effectivePlayerMode === "embed" && embedAvailability === "available") {
        void startEpisodeEmbed(episode);
      } else if (torrentAvailability === "available") {
        void startEpisodeStream(episode, selectedTorrent ?? undefined);
      }
    },
    [
      effectivePlayerMode,
      embedAvailability,
      torrentAvailability,
      selectedTorrent,
      startEpisodeEmbed,
      startEpisodeStream,
    ]
  );

  const episodeResolutionEntries = useMemo(
    () =>
      selectedEpisode
        ? buildTorrentResolutionOptions(selectedEpisode.torrents, (t) =>
            t.size_bytes ? formatBytes(t.size_bytes) : ""
          )
        : [],
    [selectedEpisode]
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
    [rememberChoice]
  );

  const handleSelectResolution = useCallback(
    (option: ResolutionOption) => {
      const mode = resolutionModalMode;
      setResolutionModalMode(null);
      if (!selectedEpisode || !mode) return;
      if (mode === "torrent") {
        const match = episodeResolutionEntries.find(
          (e) => e.option.id === option.id
        );
        const target =
          match?.torrent ?? selectedTorrent ?? selectedEpisode.torrents[0];
        if (target) {
          setSelectedTorrent(target);
          void startEpisodeStream(selectedEpisode, target);
        }
      } else {
        void startEpisodeEmbed(selectedEpisode);
      }
    },
    [
      resolutionModalMode,
      selectedEpisode,
      episodeResolutionEntries,
      selectedTorrent,
      startEpisodeStream,
      startEpisodeEmbed,
    ]
  );

  // Keyboard shortcuts (1 = Torrent, 2 = Embed) while Watch Mode modal is open
  useEffect(() => {
    if (!showModeModal || !selectedEpisode || !show) return;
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
    selectedEpisode,
    show,
    torrentAvailability,
    embedAvailability,
    handleChooseWatchMode,
  ]);

  const handleToggleAutoPlay = () => {
    const next = !autoPlay;
    setAutoPlay(next);
    try {
      window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (
      !autoPlay ||
      !selectedEpisode ||
      embedUrl ||
      streamUrl ||
      streamLoading ||
      streamError ||
      isEpisodeUnavailable ||
      isCheckingSources
    ) {
      return;
    }

    const epKey = `${selectedEpisode.season}:${selectedEpisode.number}`;
    if (autoPlayedEpRef.current === epKey) return;

    if (effectivePlayerMode === "embed" && embedAvailability === "available") {
      autoPlayedEpRef.current = epKey;
      const timer = window.setTimeout(() => {
        void startEpisodeEmbed(selectedEpisode);
      }, 0);
      return () => window.clearTimeout(timer);
    } else if (
      effectivePlayerMode === "torrent" &&
      torrentAvailability === "available" &&
      selectedTorrent
    ) {
      autoPlayedEpRef.current = epKey;
      const timer = window.setTimeout(() => {
        void startEpisodeStream(selectedEpisode, selectedTorrent);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [
    autoPlay,
    selectedEpisode,
    effectivePlayerMode,
    embedAvailability,
    torrentAvailability,
    isEpisodeUnavailable,
    isCheckingSources,
    show?.imdb_id,
    selectedTorrent,
    embedUrl,
    streamUrl,
    streamLoading,
    streamError,
    startEpisodeEmbed,
    startEpisodeStream,
  ]);

  const handleSelectEpisode = (ep: SeriesEpisode) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSelectedEpisode(ep);
    setSelectedTorrent(ep.torrents[0] ?? null);
    setSelectedServerOverride(null);
    setEmbedUrl(null);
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
    else if (tab === "movies" || tab === "series" || tab === "anime" || tab === "sports")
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

      <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-12 sm:pb-16">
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
            variant="series"
            className="rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold backdrop-blur-md"
          />
        </div>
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
          <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Player Stage + Utility Bar + Season/Episode Selector */}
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
                    title={`${show.name} ${epCode}`}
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
                    title={selectedEpisode ? `${show.name} · ${epCode}` : show.name}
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
                    onPlaying={(e) => {
                      setVideoBuffering(false);
                      const video = e.currentTarget;
                      saveContinueWatching(video.currentTime, video.duration);
                    }}
                    onSeeked={(e) => {
                      if (e.currentTarget.readyState >= 2) {
                        setVideoBuffering(false);
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget;
                      if (!v.paused && v.readyState >= 3) {
                        setVideoBuffering(false);
                      }
                      if (
                        !Number.isFinite(v.currentTime) ||
                        !Number.isFinite(v.duration) ||
                        v.duration <= 0 ||
                        Math.floor(v.currentTime) % 5 !== 0
                      ) {
                        return;
                      }
                      saveContinueWatching(v.currentTime, v.duration);
                    }}
                    onError={() => {
                      setVideoBuffering(false);
                      setStreamUrl(null);
                      setInfoHash(null);
                      setStreamStats(null);
                      setStreamError(
                        "Your browser could not play this torrent format or the stream dropped. Try another release or switch to Embed mode."
                      );
                    }}
                    overlay={
                      videoBuffering ? (
                        <StreamLoader
                          overlay
                          label={`Buffering ${epCode}...`}
                          sublabel={
                            streamStats
                              ? `${formatSpeed(streamStats.downloadSpeed)} · ${streamStats.numPeers} peer${streamStats.numPeers === 1 ? "" : "s"} · ${progressPct.toFixed(1)}% buffered`
                              : selectedTorrent?.quality || undefined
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
                          label={
                            playerMode === "embed"
                              ? streamStatusText
                              : `Connecting to peers & preparing ${epCode}...`
                          }
                          sublabel={
                            playerMode === "torrent" && selectedTorrent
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
                          {selectedEpisode && (
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handlePlayEpisode(selectedEpisode)}
                                className="px-5 py-2 rounded-full bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
                              >
                                Try Again
                              </button>
                              {playerMode === "torrent" &&
                                embedAvailability === "available" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPlayerMode("embed");
                                      void startEpisodeEmbed(selectedEpisode);
                                    }}
                                    className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition cursor-pointer"
                                  >
                                    Switch to Embed
                                  </button>
                                )}
                              {playerMode === "embed" &&
                                torrentAvailability === "available" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPlayerMode("torrent");
                                      void startEpisodeStream(
                                        selectedEpisode,
                                        selectedTorrent ?? undefined
                                      );
                                    }}
                                    className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition cursor-pointer"
                                  >
                                    Switch to Torrent
                                  </button>
                                )}
                            </div>
                          )}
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
                              This episode is not available
                            </p>
                            <p className="text-xs leading-relaxed text-slate-300/90">
                              No torrent or embed streams are available for{" "}
                              {epCode} across all servers, sources, and
                              resolutions right now.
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
                            if (!selectedEpisode) return;
                            try {
                              const savedMode = window.localStorage.getItem(
                                PREFERRED_MODE_STORAGE_KEY
                              );
                              if (
                                savedMode === "torrent" &&
                                torrentAvailability === "available"
                              ) {
                                setPlayerMode("torrent");
                                setStreamError(null);
                                void startEpisodeStream(
                                  selectedEpisode,
                                  selectedTorrent ?? undefined
                                );
                                return;
                              }
                              if (
                                savedMode === "embed" &&
                                embedAvailability === "available"
                              ) {
                                setPlayerMode("embed");
                                setStreamError(null);
                                void startEpisodeEmbed(selectedEpisode);
                                return;
                              }
                            } catch {
                              // ignore storage errors
                            }
                            setShowModeModal(true);
                          }}
                          disabled={!selectedEpisode || !hasAnyAvailableSource}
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
                      ) : selectedTorrent ? (
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300">
                          <span>★</span>
                          <span>{selectedTorrent.quality}</span>
                        </span>
                      ) : null}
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

              {embedUrl && (
                <EmbedShieldNotice
                  popupShield={popupShield}
                  onTogglePopupShield={togglePopupShield}
                  adFreeAlternative="Torrent"
                  isMainAdFreeServer={selectedServer < MAIN_TV_EMBED_SERVER_COUNT}
                  serverName={TV_EMBED_SERVERS[selectedServer]}
                />
              )}

              {/* Control & Quality Bar (matches Movie watch view) */}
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
                              ? "Torrent is not available for this episode"
                              : "Ad-free direct torrent stream"
                        }
                        onClick={() => {
                          setPlayerMode("torrent");
                          setStreamError(null);
                          if (embedUrl && selectedEpisode) {
                            setEmbedUrl(null);
                            void startEpisodeStream(
                              selectedEpisode,
                              selectedTorrent ?? undefined
                            );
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
                              ? "Embed is not available for this episode"
                              : "External embed server (sometimes shows ads)"
                        }
                        onClick={() => {
                          setPlayerMode("embed");
                          setStreamError(null);
                          if ((streamUrl || embedUrl) && selectedEpisode) {
                            void startEpisodeEmbed(selectedEpisode);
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
                  {isEpisodeUnavailable ? (
                    <div className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-400/25 px-3 py-1.5 text-xs font-medium text-red-300 w-fit">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                      <span>
                        This episode is not available on any server, source, or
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
                      {TV_EMBED_SERVERS.map((serverName, index) => {
                        const isSelected = selectedServer === index;
                        const isMain = index < MAIN_TV_EMBED_SERVER_COUNT;
                        return (
                          <span
                            key={serverName}
                            className="inline-flex items-center gap-1.5"
                          >
                            {index === MAIN_TV_EMBED_SERVER_COUNT && (
                              <span className="h-3.5 w-px bg-white/15 mx-0.5" aria-hidden="true" />
                            )}
                            <button
                              type="button"
                              disabled={streamLoading || !show.imdb_id}
                              onClick={() => {
                                setSelectedServerOverride(index);
                                if (selectedEpisode) {
                                  void startEpisodeEmbed(selectedEpisode, index);
                                }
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
                    selectedEpisode &&
                    selectedEpisode.torrents.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">
                          Quality:
                        </span>
                        {selectedEpisode.torrents.slice(0, 6).map((t, i) => {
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
                                  ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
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

                {/* Watch Trailer button — hidden when no trailer ID is available */}
                <TrailerButton youtubeId={null} title={show.name} />
              </div>

              {/* Seasons & Episodes Picker */}
              {seasons.length > 0 && (
                <section className="mt-6 rounded-2xl bg-[#101424]/90 border border-white/[0.08] p-4 sm:p-5">
                  {/* Clear Season Selection Header */}
                  <div className="flex flex-col gap-3 pb-4 mb-4 border-b border-white/[0.08]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F6BFF]/15 border border-[#4F8BFF]/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9AB8FF]">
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
                            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                              active
                                ? "bg-[#2F6BFF] border-[#5B8EFF] text-white shadow-[0_0_16px_rgba(47,107,255,0.4)]"
                                : "bg-white/[0.04] border-white/[0.08] text-slate-300 hover:bg-white/[0.1] hover:text-white"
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

                <div className="relative p-5 sm:p-6 space-y-6">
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

                  <p className="text-[13px] sm:text-sm leading-6 text-slate-300/90 line-clamp-6">
                    {show.summary}
                  </p>

                  <dl className="space-y-3.5 border-t border-white/[0.07] pt-5 text-xs sm:text-[13px]">
                    {show.genres.length > 0 && (
                      <div className="grid grid-cols-[84px_1fr] items-start gap-3">
                        <dt className="text-slate-500 pt-0.5">Genres</dt>
                        <dd className="flex flex-wrap gap-2">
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

      {/* Choose How to Watch Modal */}
      {showModeModal && show && selectedEpisode && (
        <div
          role="dialog"
          aria-modal="true"
          data-tv-focus-scope=""
          aria-labelledby="series-watch-mode-modal-title"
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
                  id="series-watch-mode-modal-title"
                  className="text-xl sm:text-[22px] font-bold text-white tracking-tight"
                >
                  How do you want to watch?
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                  Choose a source for{" "}
                  <span className="text-white font-semibold">
                    {show.name} {epCode}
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
                      ? "Please wait — loading available torrent sources for this episode."
                      : "No torrent sources are currently available for this episode."}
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
                      ? "Please wait — checking available embed servers for this episode."
                      : "No embed sources are currently available for this episode."}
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
                        PREFERRED_MODE_STORAGE_KEY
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
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                    1
                  </kbd>
                  <span>Torrent</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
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
        open={Boolean(resolutionModalMode && show && selectedEpisode)}
        mode={resolutionModalMode ?? "embed"}
        title={show && selectedEpisode ? `${show.name} ${epCode}` : ""}
        options={
          resolutionModalMode === "torrent"
            ? episodeResolutionEntries.map((e) => e.option)
            : EMBED_RESOLUTION_OPTIONS
        }
        onSelect={handleSelectResolution}
        onBack={() => {
          setResolutionModalMode(null);
          setShowModeModal(true);
        }}
        onClose={() => setResolutionModalMode(null)}
      />
    </div>
  );
}
