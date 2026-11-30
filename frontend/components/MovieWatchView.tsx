"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import StreamLoader from "@/components/StreamLoader";
import RatingBadge from "@/components/RatingBadge";
import SubtitleControls, {
  type SubtitleSize,
} from "@/components/SubtitleControls";
import { useMyList } from "@/lib/myList";
import { upsertContinueWatching } from "@/lib/continueWatching";
import {
  convertSrtToVtt,
  shiftVttTimestamps,
  type SubtitleTrack,
} from "@/lib/subtitles";
import {
  formatSpeed,
  getDownloadableTorrents,
  getMagnetLink,
  getTorrentDownloadUrl,
  pickBestTorrent,
  rankTorrentsForStreaming,
} from "@/lib/torrent";
import type {
  Movie,
  MovieDetailResponse,
  StreamStats,
  Torrent,
} from "@/types/movie";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";
const AUTOPLAY_STORAGE_KEY = "arvlflix_autoplay";
const PREFERRED_MODE_STORAGE_KEY = "arvlflix_preferred_watch_mode";
const SUBTITLE_LANG_STORAGE_KEY = "arvlflix_sub_lang";
const SUBTITLE_ENABLED_STORAGE_KEY = "arvlflix_sub_enabled";
const SUBTITLE_SIZE_STORAGE_KEY = "arvlflix_sub_size";

const EMBED_SERVERS = [
  "VidSrc V2",
  "VidSrc V1",
  "VidFast",
  "VidBolt",
  "VidRush",
  "VidMoly",
  "MappleTV",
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
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  const [loadingMovie, setLoadingMovie] = useState<boolean>(
    () => !readCachedMovie(movieId),
  );
  const [movieError, setMovieError] = useState<string | null>(null);

  // Player & streaming state
  const [playerMode, setPlayerMode] = useState<"embed" | "torrent">("embed");
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [selectedServer, setSelectedServer] = useState<number>(0);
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
  const [showTrailer, setShowTrailer] = useState(false);
  const [showModeModal, setShowModeModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [rememberChoice, setRememberChoice] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(PREFERRED_MODE_STORAGE_KEY);
    return saved === "torrent" || saved === "embed";
  });

  // Subtitle state (3 layers: local upload -> bundled torrent -> OpenSubtitles v3)
  const [externalSubtitles, setExternalSubtitles] = useState<SubtitleTrack[]>(
    [],
  );
  const [torrentSubtitles, setTorrentSubtitles] = useState<SubtitleTrack[]>([]);
  const [localSubtitles, setLocalSubtitles] = useState<SubtitleTrack[]>([]);
  const [subtitlesLoadingList, setSubtitlesLoadingList] = useState(false);
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string | null>(
    null,
  );
  const [subtitleOffset, setSubtitleOffset] = useState(0);
  const [subtitleSize, setSubtitleSize] = useState<SubtitleSize>(() => {
    if (typeof window === "undefined") return "md";
    const saved = window.localStorage.getItem(SUBTITLE_SIZE_STORAGE_KEY);
    return saved === "sm" || saved === "md" || saved === "lg" || saved === "xl"
      ? saved
      : "md";
  });
  const [subtitleTrackLoading, setSubtitleTrackLoading] = useState(false);
  const [subtitleError, setSubtitleError] = useState<string | null>(null);
  const [activeVttUrl, setActiveVttUrl] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const autoPlayedRef = useRef(false);
  const prefetchedHashRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const vttCacheRef = useRef<Map<string, string>>(new Map());
  const userPickedSubtitleRef = useRef(false);
  const lastEmbedSaveAtRef = useRef(0);

  const allSubtitles = useMemo(
    () => [...localSubtitles, ...torrentSubtitles, ...externalSubtitles],
    [localSubtitles, torrentSubtitles, externalSubtitles],
  );

  const activeSubtitleTrack = useMemo(
    () => allSubtitles.find((t) => t.id === selectedSubtitleId) ?? null,
    [allSubtitles, selectedSubtitleId],
  );

  const downloadableTorrents = useMemo(
    () => getDownloadableTorrents(movie?.torrents),
    [movie?.torrents],
  );

  const enableActiveTextTrack = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = activeVttUrl ? "showing" : "disabled";
    }
  }, [activeVttUrl]);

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
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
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

  // Fetch OpenSubtitles v3 tracks automatically once IMDb ID is available
  useEffect(() => {
    const imdbCode = movie?.imdb_code?.trim();
    if (!imdbCode) return;

    let active = true;
    const controller = new AbortController();
    setSubtitlesLoadingList(true);

    const releaseHint =
      movie?.torrents?.[0]?.title || movie?.torrents?.[0]?.quality || "";
    const params = new URLSearchParams({ imdb: imdbCode });
    if (releaseHint) params.set("release", releaseHint);

    fetch(`/api/subtitles?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { subtitles: [] }))
      .then((data: { subtitles?: SubtitleTrack[] }) => {
        if (!active) return;
        setExternalSubtitles(
          Array.isArray(data?.subtitles) ? data.subtitles : [],
        );
      })
      .catch(() => {
        // Silent fallback if subtitle service is temporarily unreachable
      })
      .finally(() => {
        if (active) setSubtitlesLoadingList(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [movie?.imdb_code]);

  // Auto-select best subtitle track (prefers bundled synced torrent sub, then user's saved language / English)
  useEffect(() => {
    if (userPickedSubtitleRef.current || allSubtitles.length === 0) return;
    if (typeof window !== "undefined") {
      const enabledPref = window.localStorage.getItem(
        SUBTITLE_ENABLED_STORAGE_KEY,
      );
      if (enabledPref === "false") return;
    }

    const prefLang =
      (typeof window !== "undefined"
        ? window.localStorage.getItem(SUBTITLE_LANG_STORAGE_KEY)
        : null) || "en";

    const pickFrom = (pool: SubtitleTrack[]) =>
      pool.find((t) => t.lang === prefLang) ??
      pool.find((t) => t.lang === "en") ??
      pool[0];

    const best =
      (torrentSubtitles.length > 0 ? pickFrom(torrentSubtitles) : undefined) ??
      pickFrom(allSubtitles);

    if (best && best.id !== selectedSubtitleId) {
      setSelectedSubtitleId(best.id);
      setSubtitleOffset(0);
    }
  }, [allSubtitles, torrentSubtitles, selectedSubtitleId]);

  // Load selected subtitle VTT (cached in memory) and apply instant sync offset via Blob URL
  useEffect(() => {
    if (!activeSubtitleTrack) {
      setActiveVttUrl(null);
      setSubtitleError(null);
      setSubtitleTrackLoading(false);
      return;
    }

    let cancelled = false;
    let createdBlobUrl: string | null = null;
    const controller = new AbortController();

    const loadTrack = async () => {
      setSubtitleError(null);
      let rawVtt = vttCacheRef.current.get(activeSubtitleTrack.id);

      if (!rawVtt) {
        setSubtitleTrackLoading(true);
        try {
          const res = await fetch(activeSubtitleTrack.url, {
            signal: controller.signal,
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const text = await res.text();
          rawVtt = convertSrtToVtt(text);
          vttCacheRef.current.set(activeSubtitleTrack.id, rawVtt);
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          if (!cancelled) {
            setSubtitleError(
              "Could not load this subtitle track — try another variant or load a local .srt.",
            );
            setActiveVttUrl(null);
          }
          return;
        } finally {
          if (!cancelled) setSubtitleTrackLoading(false);
        }
      }

      if (cancelled || !rawVtt) return;
      const shifted = shiftVttTimestamps(rawVtt, subtitleOffset);
      const blob = new Blob([shifted], { type: "text/vtt;charset=utf-8" });
      createdBlobUrl = URL.createObjectURL(blob);
      setActiveVttUrl(createdBlobUrl);
    };

    void loadTrack();

    return () => {
      cancelled = true;
      controller.abort();
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [activeSubtitleTrack, subtitleOffset]);

  // Ensure the browser displays the active subtitle track immediately when changed or shifted
  useEffect(() => {
    enableActiveTextTrack();
  }, [enableActiveTextTrack, streamUrl]);

  // Escape key exits Focus mode, Trailer modal, Watch Mode modal, or Download modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusMode(false);
        setShowTrailer(false);
        setShowModeModal(false);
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
          const res = await fetch(`${BACKEND_URL}/api/stream`, {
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
            setStreamUrl(data.streamUrl);
            setVideoBuffering(true);
            setInfoHash(data.infoHash ?? null);
            setTorrentSubtitles(
              Array.isArray(data.subtitles) ? data.subtitles : [],
            );
            return;
          }

          // Non-JSON 5xx from Next.js proxy means the backend on port 3001 is down/unreachable
          if (!data && res.status >= 500) {
            setStreamError(
              "Streaming backend on port 3001 is not running. Please launch start-app.bat.",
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
          "Could not connect to streaming backend. Make sure the backend server is running on port 3001.",
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamLoading(false);
          setStreamStatusText("Connecting to peers & preparing stream...");
        }
      }
    },
    [selectedTorrent],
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
          setSelectedServer(data.serverIndex);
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
      if (playerMode === "embed") {
        void startEmbed(targetMovie);
      } else {
        void startStream(targetMovie);
      }
    },
    [playerMode, startEmbed, startStream],
  );

  const handleChooseWatchMode = useCallback(
    (mode: "torrent" | "embed", targetMovie: Movie) => {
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
      if (mode === "torrent") {
        void startStream(targetMovie);
      } else {
        void startEmbed(targetMovie);
      }
    },
    [rememberChoice, startEmbed, startStream],
  );

  // Keyboard shortcuts (1 = Torrent, 2 = Embed) while Watch Mode modal is open
  useEffect(() => {
    if (!showModeModal || !movie) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "1" && selectedTorrent) {
        e.preventDefault();
        handleChooseWatchMode("torrent", movie);
      } else if (e.key === "2" && movie.imdb_code) {
        e.preventDefault();
        handleChooseWatchMode("embed", movie);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModeModal, movie, selectedTorrent, handleChooseWatchMode]);

  // Pre-warm the selected torrent in the background when in torrent mode
  // so peers connect and the opening ~1.5 MB buffers before the user even clicks Play
  useEffect(() => {
    if (
      playerMode !== "torrent" ||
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
    fetch(`${BACKEND_URL}/api/prefetch`, {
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
  }, [playerMode, movie, selectedTorrent, streamUrl, streamLoading, autoPlay]);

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
      playerMode === "embed"
        ? Boolean(movie?.imdb_code)
        : Boolean(movie?.torrents?.length);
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
    playerMode,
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

  const handleSelectSubtitle = (trackId: string | null) => {
    userPickedSubtitleRef.current = true;
    setSelectedSubtitleId(trackId);
    setSubtitleOffset(0);
    try {
      window.localStorage.setItem(
        SUBTITLE_ENABLED_STORAGE_KEY,
        trackId ? "true" : "false",
      );
      if (trackId) {
        const picked = allSubtitles.find((t) => t.id === trackId);
        if (picked?.lang) {
          window.localStorage.setItem(SUBTITLE_LANG_STORAGE_KEY, picked.lang);
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleChangeSubtitleSize = (nextSize: SubtitleSize) => {
    setSubtitleSize(nextSize);
    try {
      window.localStorage.setItem(SUBTITLE_SIZE_STORAGE_KEY, nextSize);
    } catch {
      // ignore storage errors
    }
    // Force an immediate cue repaint in Chrome/Edge even when video is paused
    const video = videoRef.current;
    if (video?.textTracks && activeVttUrl) {
      requestAnimationFrame(() => {
        for (let i = 0; i < video.textTracks.length; i++) {
          if (video.textTracks[i].mode === "showing") {
            video.textTracks[i].mode = "hidden";
            video.textTracks[i].mode = "showing";
          }
        }
      });
    }
  };

  const handleUploadSubtitle = async (file: File) => {
    try {
      const rawText = await file.text();
      const vtt = convertSrtToVtt(rawText);
      const id = `local_${Date.now()}`;
      vttCacheRef.current.set(id, vtt);
      const cleanName = file.name.replace(/\.(srt|vtt)$/i, "");
      const track: SubtitleTrack = {
        id,
        lang: "en",
        langLabel: cleanName.slice(0, 18) || "Custom",
        label: cleanName || "Custom Subtitle",
        url: "",
        source: "local",
        releaseName: file.name,
      };
      setLocalSubtitles((prev) => [track, ...prev]);
      userPickedSubtitleRef.current = true;
      setSelectedSubtitleId(id);
      setSubtitleOffset(0);
      setSubtitleError(null);
    } catch {
      setSubtitleError("Could not read that subtitle file.");
    }
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "home") {
      router.push("/");
    } else if (tab === "movies" || tab === "series" || tab === "anime") {
      router.push(`/${tab}`);
    } else {
      router.push(`/?tab=${tab}`);
    }
  };

  const handleSearchIconClick = () => {
    router.push("/?focusSearch=1");
  };

  const handleOpenSuggestion = (suggested: Movie) => {
    try {
      window.sessionStorage.setItem(
        `arvlflix_movie_${suggested.id}`,
        JSON.stringify(suggested),
      );
    } catch {
      // ignore storage errors
    }
    router.push(`/movie/${suggested.id}`);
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
    <div className="min-h-screen bg-transparent text-white flex flex-col">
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

      <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-16">
        {/* Back / Return button */}
        <div className="mb-4 flex items-center">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push("/movies");
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs sm:text-sm font-semibold text-slate-200 hover:text-white backdrop-blur-md transition cursor-pointer"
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
                      key={embedUrl}
                      src={embedUrl}
                      title={movie.title_english}
                      className="absolute top-0 left-0 h-full w-full border-0 bg-black"
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      scrolling="no"
                    />
                  ) : streamUrl ? (
                    <>
                      <video
                        ref={videoRef}
                        key={streamUrl}
                        controls
                        autoPlay
                        crossOrigin="anonymous"
                        preload="auto"
                        poster={backdropUrl || undefined}
                        src={streamUrl}
                        onLoadedMetadata={enableActiveTextTrack}
                        onLoadStart={() => setVideoBuffering(true)}
                        onWaiting={() => setVideoBuffering(true)}
                        onStalled={() => setVideoBuffering(true)}
                        onCanPlay={() => setVideoBuffering(false)}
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
                        onError={() => setVideoBuffering(false)}
                        className={`h-full w-full bg-black object-contain sub-size-${subtitleSize}`}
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
                      </video>
                      {videoBuffering && (
                        <StreamLoader
                          overlay
                          label="Buffering stream..."
                          sublabel={
                            streamStats
                              ? `${formatSpeed(streamStats.downloadSpeed)} · ${streamStats.numPeers} peer${streamStats.numPeers === 1 ? "" : "s"} · ${progressPct.toFixed(1)}% buffered`
                              : `${activeQualityLabel}${selectedTorrent?.size ? ` · ${selectedTorrent.size}` : ""}`
                          }
                        />
                      )}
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
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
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
                                  selectedTorrent
                                ) {
                                  setPlayerMode("torrent");
                                  setStreamError(null);
                                  void startStream(movie);
                                  return;
                                }
                                if (savedMode === "embed" && movie.imdb_code) {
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
                            disabled={!movie.imdb_code && !selectedTorrent}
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
                              {Boolean(movie.imdb_code) || Boolean(selectedTorrent)
                                ? "PLAY NOW"
                                : "UNAVAILABLE"}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Bottom overlay inside player (Title left, Quality badge right) */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 py-4">
                        <h1 className="text-base sm:text-lg font-bold text-white drop-shadow line-clamp-1">
                          {movie.title_english}
                        </h1>
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-amber-400/35 text-xs font-semibold text-amber-300">
                          <span>★</span>
                          <span>
                            {selectedTorrent?.type
                              ? `${selectedTorrent.type.toUpperCase()} · ${activeQualityLabel}`
                              : activeQualityLabel}
                          </span>
                        </span>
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

                {/* Player Utility & Quality Control Bar (matches screenshot bottom bar) */}
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#101424]/85 border border-white/[0.08] px-4 py-3">
                  <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Player Source Toggle: Embed (Vidsrc) vs Torrent */}
                    <div className="inline-flex items-center rounded-lg bg-white/[0.05] p-0.5 border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => {
                          setPlayerMode("embed");
                          setStreamError(null);
                          if (streamUrl || embedUrl) {
                            void startEmbed(movie);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                          playerMode === "embed"
                            ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        Embed
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlayerMode("torrent");
                          setStreamError(null);
                          if (embedUrl) {
                            setEmbedUrl(null);
                            void startStream(movie);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                          playerMode === "torrent"
                            ? "bg-[#2F6BFF] text-white shadow-[0_0_12px_rgba(47,107,255,0.4)]"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        Torrent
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

                    {/* Trailer button if available */}
                    {movie.yt_trailer_code && (
                      <button
                        type="button"
                        onClick={() => setShowTrailer(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <rect width="18" height="14" x="3" y="5" rx="2" />
                          <path d="m10 9 5 3-5 3V9Z" fill="currentColor" />
                        </svg>
                        <span>Trailer</span>
                      </button>
                    )}
                    </div>

                    {/* Embed Server Picker (only in Embed mode) */}
                    {playerMode === "embed" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">
                          Server:
                        </span>
                        {EMBED_SERVERS.map((serverName, index) => {
                          const isSelected = selectedServer === index;
                          return (
                            <button
                              key={serverName}
                              type="button"
                              disabled={streamLoading || !movie.imdb_code}
                              onClick={() => {
                                setSelectedServer(index);
                                void startEmbed(movie, index);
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
                        })}
                      </div>
                    )}

                    {/* Quality / Torrent Selector (only in Torrent mode) */}
                    {playerMode === "torrent" &&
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
                                t.type === "tpb"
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

                  {/* Download Torrent button — anchored at the very end of the bar */}
                  <button
                    type="button"
                    disabled={downloadableTorrents.length === 0}
                    onClick={() => setShowDownloadModal(true)}
                    title={
                      downloadableTorrents.length > 0
                        ? `Download torrent (${downloadableTorrents.length} option${downloadableTorrents.length === 1 ? "" : "s"})`
                        : "No torrents available for this movie"
                    }
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 hover:text-white shadow-[0_0_20px_rgba(16,185,129,0.18)] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 3v12" />
                      <path d="m7 10 5 5 5-5" />
                      <path d="M5 20h14" />
                    </svg>
                    <span>Download</span>
                  </button>
                </div>
              </div>

              {/* RIGHT: Breadcrumb + Movie Info Sidebar + Share Card */}
              <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
                {/* Breadcrumb (Home / Movie / Title) */}
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-2 text-xs text-slate-400 px-1"
                >
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 hover:text-white transition"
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
                      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    <span>Home</span>
                  </Link>
                  <span className="text-slate-600">/</span>
                  <Link
                    href="/?tab=movies"
                    className="hover:text-white transition"
                  >
                    Movie
                  </Link>
                  <span className="text-slate-600">/</span>
                  <span className="text-slate-200 font-medium truncate">
                    {movie.title_english}
                  </span>
                </nav>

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

                  <div className="relative p-5 space-y-5">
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
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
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
                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-300/90 line-clamp-6">
                      {description}
                    </p>

                    {/* Structured Metadata Table */}
                    <dl className="space-y-2.5 border-t border-white/[0.07] pt-4 text-xs">
                      {movie.genres && movie.genres.length > 0 && (
                        <div className="grid grid-cols-[76px_1fr] items-start gap-2">
                          <dt className="text-slate-500 pt-0.5">Genres</dt>
                          <dd className="flex flex-wrap gap-1.5">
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
                        <div className="grid grid-cols-[76px_1fr] gap-2">
                          <dt className="text-slate-500">Language</dt>
                          <dd className="text-slate-200 font-medium">
                            {formatLanguage(movie.language)}
                          </dd>
                        </div>
                      )}

                      {movie.year > 0 && (
                        <div className="grid grid-cols-[76px_1fr] gap-2">
                          <dt className="text-slate-500">Released</dt>
                          <dd className="text-slate-200 font-medium">
                            {movie.year}
                          </dd>
                        </div>
                      )}

                      {movie.cast && movie.cast.length > 0 && (
                        <div className="grid grid-cols-[76px_1fr] gap-2">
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
                        <div className="grid grid-cols-[76px_1fr] gap-2">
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

            {/* Suggested / Similar Movies */}
            {suggestions.length > 0 && (
              <section className="mt-12">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white mb-5">
                  You may also like
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {suggestions.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => handleOpenSuggestion(item)}
                      className="group relative rounded-md overflow-hidden bg-[#101424] border border-white/[0.08] hover:border-white/25 transition-all duration-300 cursor-pointer shadow-[0_12px_30px_rgba(0,0,0,0.4)]"
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#161B30]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            item.large_cover_image || item.medium_cover_image
                          }
                          alt={item.title_english}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                        {item.rating > 0 && (
                          <RatingBadge
                            rating={item.rating}
                            className="absolute top-2.5 left-2.5"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 p-3">
                          <h4 className="text-sm font-bold text-white line-clamp-1">
                            {item.title_english}
                          </h4>
                          <p className="text-[11px] text-slate-300/80 mt-0.5">
                            {item.genres?.[0] || "Movie"} · {item.year}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Choose How to Watch Modal */}
      {showModeModal && movie && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="watch-mode-modal-title"
          onClick={() => setShowModeModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-4 animate-[fadeIn_150ms_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[580px] rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-6 sm:p-7 transition-all duration-200"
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

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Torrent Card */}
              <button
                type="button"
                disabled={!selectedTorrent}
                onClick={() => handleChooseWatchMode("torrent", movie)}
                className="group flex flex-col text-left rounded-2xl bg-[#1A2136] hover:bg-[#1E2740] border border-[#5B7CFF]/75 hover:border-[#7492FF] shadow-[0_0_24px_rgba(79,117,255,0.22)] p-5 transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFF]"
              >
                <div className="w-full flex items-start justify-between gap-2">
                  <span className="h-10 w-10 rounded-xl bg-[#5B7CFF]/15 border border-[#5B7CFF]/25 text-[#8AA5FF] flex items-center justify-center">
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
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#5B7CFF] text-[11px] font-semibold text-white shadow-sm">
                    Best quality
                  </span>
                </div>

                <div className="mt-4 text-base font-bold text-white">
                  Torrent
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400 group-hover:text-slate-300">
                  Full HD and up. Takes a little longer to buffer before
                  playback starts.
                </p>

                <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    1080p+
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    ~20s start
                  </span>
                </div>
              </button>

              {/* Embed Card */}
              <button
                type="button"
                disabled={!movie.imdb_code}
                onClick={() => handleChooseWatchMode("embed", movie)}
                className="group flex flex-col text-left rounded-2xl bg-[#171C2B] hover:bg-[#1D2336] border border-white/[0.08] hover:border-emerald-400/50 p-5 transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <div className="w-full flex items-start justify-between gap-2">
                  <span className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/20 text-emerald-400 flex items-center justify-center">
                    <svg
                      className="h-5 w-5 fill-current"
                      viewBox="0 0 24 24"
                    >
                      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
                    </svg>
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-semibold text-emerald-300">
                    Instant
                  </span>
                </div>

                <div className="mt-4 text-base font-bold text-white">Embed</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400 group-hover:text-slate-300">
                  Starts right away at standard quality. Best for a quick look
                  or slow connections.
                </p>

                <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    720p
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    Starts instantly
                  </span>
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

      {/* Download Torrent Modal */}
      {showDownloadModal && movie && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="download-torrent-modal-title"
          onClick={() => setShowDownloadModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-4 animate-[fadeIn_150ms_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] max-h-[85vh] flex flex-col rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-6 transition-all duration-200"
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

      {/* Optional YouTube Trailer Modal */}
      {showTrailer && movie?.yt_trailer_code && (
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
                {movie.title_english} — Official Trailer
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
                src={`https://www.youtube.com/embed/${movie.yt_trailer_code}?autoplay=1`}
                title={`${movie.title_english} Trailer`}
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
