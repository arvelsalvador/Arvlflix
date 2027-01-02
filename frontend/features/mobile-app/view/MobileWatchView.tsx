"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { buildGenreCatalogHref } from "@/lib/genreFilterContext";
import { upsertContinueWatching, useContinueWatching } from "@/lib/continueWatching";
import { stripHtml } from "@/lib/series";
import { getDownloadableTorrents, getMagnetLink, getTorrentDownloadUrl } from "@/lib/torrent";
import type { AnimeDetailResponse, AnimeEpisode, AnimeSeasonOption, AnimeShow, AnimeTorrent } from "@/types/anime";
import type { Movie, MovieDetailResponse } from "@/types/movie";
import type { SeriesDetailResponse, SeriesEpisode, SeriesShow } from "@/types/series";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  animeToMobileItem,
  getMobileWatchHref,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
  type MobileMediaKind,
} from "../model/mobileTypes";
import HorizontalCarousel from "./HorizontalCarousel";
import {
  AlertTriangleIcon,
  BackIcon,
  BookmarkIcon,
  ChevronRightIcon,
  DownloadIcon,
  GlobeIcon,
  PlayIcon,
  RefreshIcon,
  StarIcon,
} from "./MobileIcons";
import MobileShell from "./MobileShell";
import MobileEpisodeSelector, {
  type MobileEpisodeItem,
  type MobileSeasonOption,
} from "./MobileEpisodeSelector";
import PosterCard from "./PosterCard";
import EmbedServerHint from "@/components/EmbedServerHint";
import ResolutionBadge from "@/components/ResolutionBadge";
import {
  isCamResolution,
  parseResolutionTier,
  resolveAnimeResolutionSources,
  resolveMovieResolutionSources,
  resolveSeriesResolutionSources,
  type ResolutionTier,
} from "@/lib/mediaQuality";
import {
  getCamMainServerOrder,
  getStandardMainServerOrder,
  selectBestCamEmbedServer,
} from "@/lib/camServerSelection";
import { useCamServerFailover } from "@/lib/useCamServerFailover";

const MOVIE_TV_MAIN_COUNT = 4;
const MOVIE_TV_SERVERS = [
  "BingeAPI",
  "VidPro",
  "EmbedWave",
  "VidLink",
  "VidFast",
  "CineSrc",
  "Vidora",
  "SmashyStream",
  "VidSrc.cc",
  "MultiEmbed",
  "VidSrc.xyz",
] as const;

const ANIME_MAIN_COUNT = 2;
const ANIME_SERVERS = [
  "MegaPlay Sub",
  "MegaPlay Dub",
  "BingeAPI",
  "VidLink",
  "VidFast",
  "EmbedWave",
  "VidPro",
  "CineSrc",
  "VidSrc.cc",
  "MultiEmbed",
] as const;

const SERVER_DESCRIPTORS: Record<string, { meta: string; tag: string }> = {
  BingeAPI: { meta: "1080p · Clean default", tag: "Fast" },
  VidPro: { meta: "1080p · Multi-mirror", tag: "Online" },
  EmbedWave: { meta: "1080p · Quick start", tag: "Online" },
  VidLink: { meta: "1080p · Subtitles", tag: "Online" },
  "MegaPlay Sub": { meta: "1080p · Subbed", tag: "Fast" },
  "MegaPlay Dub": { meta: "1080p · Dubbed", tag: "Online" },
};

const SUBTITLE_CHOICES = [
  { code: "en", label: "EN" },
  { code: "tl", label: "TL" },
  { code: "es", label: "ES" },
  { code: "ko", label: "KO" },
  { code: "ja", label: "JA" },
  { code: "off", label: "Off" },
] as const;

const SUBTITLE_LANG_KEY = "arvlflix_tv_sub_lang";
const AUTO_SWITCH_KEY = "arvlflix_auto_switch_server";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatEpisodeAirDate(airdate?: string): string | undefined {
  if (!airdate) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(airdate.trim());
  if (!match) return airdate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return airdate;
  return `${SHORT_MONTHS[monthIdx]} ${day}, ${year}`;
}

function formatRuntime(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function formatClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function readCachedMovie(id: string): Movie | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`arvlflix_movie_${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Movie;
    return parsed && String(parsed.id) === String(id) ? parsed : null;
  } catch {
    return null;
  }
}

function readCachedSeries(id: string): SeriesShow | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`arvlflix_series_${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeriesShow;
    return parsed && String(parsed.id) === String(id) ? parsed : null;
  } catch {
    return null;
  }
}

interface CastEntry {
  name: string;
  role?: string;
  image?: string;
}

interface MobileWatchViewProps {
  kind: MobileMediaKind;
  mediaId: string;
}

export default function MobileWatchView({
  kind,
  mediaId,
}: MobileWatchViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useMobileLang();
  const { isSaved, toggleSaved } = useMobileSaved();
  const { items: continueItems } = useContinueWatching();

  const autoplayParam = searchParams.get("autoplay") === "1";
  const seasonParam = Number(searchParams.get("season") || "0");
  const episodeParam = Number(searchParams.get("episode") || "0");
  const activeFilterGenre = searchParams.get("genre") || "";

  // Media details
  const [movieDetail, setMovieDetail] = useState<Movie | null>(() =>
    kind === "movie" ? readCachedMovie(mediaId) : null
  );
  const [seriesDetail, setSeriesDetail] = useState<SeriesShow | null>(() =>
    kind === "series" ? readCachedSeries(mediaId) : null
  );
  const [seriesEpisodes, setSeriesEpisodes] = useState<SeriesEpisode[]>([]);
  const [seriesSeasons, setSeriesSeasons] = useState<number[]>([]);
  const [animeDetail, setAnimeDetail] = useState<AnimeShow | null>(null);
  const [animeEpisodes, setAnimeEpisodes] = useState<AnimeEpisode[]>([]);
  const [animeAllTorrents, setAnimeAllTorrents] = useState<AnimeTorrent[]>([]);
  const [animeSeasons, setAnimeSeasons] = useState<AnimeSeasonOption[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [failedCastImages, setFailedCastImages] = useState<Record<string, boolean>>({});
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const [showAllCast, setShowAllCast] = useState(false);

  // Episode selection state
  const [selectedSeason, setSelectedSeason] = useState<number>(
    seasonParam > 0 ? seasonParam : 1
  );
  const [selectedSeriesEp, setSelectedSeriesEp] = useState<SeriesEpisode | null>(
    null
  );
  const [selectedAnimeEp, setSelectedAnimeEp] = useState<number>(
    episodeParam > 0 ? episodeParam : 1
  );

  // Suggestions
  const [suggestions, setSuggestions] = useState<MobileCatalogItem[]>([]);

  // Player state
  const [isWatching, setIsWatching] = useState<boolean>(autoplayParam);
  const [serverIdx, setServerIdx] = useState<number>(0);
  const [showServers, setShowServers] = useState<boolean>(false);
  const [showAltServers, setShowAltServers] = useState<boolean>(false);
  const [autoSwitchServer, setAutoSwitchServer] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const stored = window.localStorage.getItem(AUTO_SWITCH_KEY);
      return stored === null ? true : stored === "true";
    } catch {
      return true;
    }
  });
  const [showDownloads, setShowDownloads] = useState<boolean>(false);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [supportsSubtitles, setSupportsSubtitles] = useState<boolean>(false);
  const [subLang, setSubLang] = useState<string>(() => {
    if (typeof window === "undefined") return "en";
    try {
      return window.localStorage.getItem(SUBTITLE_LANG_KEY) || "en";
    } catch {
      return "en";
    }
  });
  const [streamLoading, setStreamLoading] = useState<boolean>(autoplayParam);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const embedTelemetryKey = `${kind}:${mediaId}:s${selectedSeriesEp?.season ?? 0}:e${
    kind === "series" ? (selectedSeriesEp?.number ?? 0) : selectedAnimeEp
  }`;
  const [camFailoverActive, setCamFailoverActive] = useState<boolean>(false);
  const [camTooltipDismissed, setCamTooltipDismissed] = useState<boolean>(false);
  const [embedTelemetry, setEmbedTelemetry] = useState<{
    key: string;
    exhausted: boolean;
    resolution: ResolutionTier | null | undefined;
  }>({
    key: embedTelemetryKey,
    exhausted: false,
    resolution: undefined,
  });
  const embedFailoverExhausted =
    embedTelemetry.key === embedTelemetryKey && embedTelemetry.exhausted;
  const detectedEmbedResolution =
    embedTelemetry.key === embedTelemetryKey
      ? embedTelemetry.resolution
      : undefined;
  const [camFailoverOrder, setCamFailoverOrder] = useState<readonly number[]>(
    () => getStandardMainServerOrder(kind === "series" ? "tv" : kind)
  );

  const playerTopRef = useRef<HTMLDivElement | null>(null);
  const embedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const downloadsRef = useRef<HTMLDivElement | null>(null);
  const serverSectionRef = useRef<HTMLDivElement | null>(null);
  const autoSwitchedCountRef = useRef<number>(0);
  const manualServerPickRef = useRef<boolean>(false);
  const skipNextServerFetchRef = useRef<boolean>(false);

  // Load media detail payload
  useEffect(() => {
    let active = true;

    async function loadDetail() {
      try {
        if (kind === "movie") {
          const res = await fetch(`/api/movies/${encodeURIComponent(mediaId)}`);
          if (!res.ok) throw new Error("Movie not found");
          const data = (await res.json()) as MovieDetailResponse;
          if (!active) return;
          setCamFailoverActive(false);
          setCamTooltipDismissed(false);
          setMovieDetail(data.movie);
          const initialSuggestions = (data.suggestions ?? [])
            .map(movieToMobileItem)
            .filter((item) => String(item.id) !== String(data.movie.id));
          if (initialSuggestions.length > 0) {
            setSuggestions(initialSuggestions);
          } else {
            const firstGenre = data.movie.genres?.[0];
            const fallbackUrl = firstGenre
              ? `/api/movies?genre=${encodeURIComponent(firstGenre)}&limit=12`
              : "/api/movies?category=popular&limit=12";
            fetch(fallbackUrl)
              .then((r) => (r.ok ? r.json() : []))
              .then((list: unknown) => {
                if (!active || !Array.isArray(list)) return;
                setSuggestions(
                  (list as Movie[])
                    .filter((m) => String(m.id) !== String(data.movie.id))
                    .slice(0, 12)
                    .map(movieToMobileItem)
                );
              })
              .catch(() => {});
          }
        } else if (kind === "series") {
          const res = await fetch(`/api/series/${encodeURIComponent(mediaId)}`);
          if (!res.ok) throw new Error("Series not found");
          const data = (await res.json()) as SeriesDetailResponse;
          if (!active) return;
          setCamFailoverActive(false);
          setCamTooltipDismissed(false);
          setSeriesDetail(data.show);
          const eps = Array.isArray(data.episodes) ? data.episodes : [];
          const seasons = Array.isArray(data.seasons) ? data.seasons : [];
          setSeriesEpisodes(eps);
          setSeriesSeasons(seasons);

          const initialSeason =
            seasonParam > 0 && seasons.includes(seasonParam)
              ? seasonParam
              : seasons[0] ?? 1;
          setSelectedSeason(initialSeason);
          const matchingEp =
            (episodeParam > 0
              ? eps.find(
                  (e) => e.season === initialSeason && e.number === episodeParam
                )
              : null) ||
            eps.find((e) => e.season === initialSeason) ||
            eps[0] ||
            null;
          setSelectedSeriesEp(matchingEp);

          const firstGenre = data.show.genres?.[0];
          const relatedUrl = firstGenre
            ? `/api/series?genre=${encodeURIComponent(firstGenre)}&limit=12`
            : "/api/series?sort=popular&limit=12";
          fetch(relatedUrl)
            .then((r) => (r.ok ? r.json() : []))
            .then((list: unknown) => {
              if (!active || !Array.isArray(list)) return;
              setSuggestions(
                (list as SeriesShow[])
                  .filter((s) => String(s.id) !== String(data.show.id))
                  .slice(0, 12)
                  .map(seriesToMobileItem)
              );
            })
            .catch(() => {});
        } else {
          const res = await fetch(`/api/anime/${encodeURIComponent(mediaId)}`);
          if (!res.ok) throw new Error("Anime not found");
          const data = (await res.json()) as AnimeDetailResponse;
          if (!active) return;
          setCamFailoverActive(false);
          setCamTooltipDismissed(false);
          setAnimeDetail(data.anime);
          const eps = Array.isArray(data.episodes) ? data.episodes : [];
          setAnimeEpisodes(eps);
          setAnimeAllTorrents(Array.isArray(data.allTorrents) ? data.allTorrents : []);
          setAnimeSeasons(Array.isArray(data.seasons) ? data.seasons : []);
          const initialEp =
            episodeParam > 0 ? episodeParam : eps[0]?.number ?? 1;
          setSelectedAnimeEp(initialEp);

          const firstGenre = data.anime.genres?.[0];
          const relatedUrl = firstGenre
            ? `/api/anime?genre=${encodeURIComponent(firstGenre)}&limit=12`
            : "/api/anime?filter=bypopularity&limit=12";
          fetch(relatedUrl)
            .then((r) => (r.ok ? r.json() : []))
            .then((list: unknown) => {
              if (!active || !Array.isArray(list)) return;
              setSuggestions(
                (list as AnimeShow[])
                  .filter((a) => String(a.id) !== String(data.anime.id))
                  .slice(0, 12)
                  .map(animeToMobileItem)
              );
            })
            .catch(() => {});
        }
        if (active) setError(null);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load title");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDetail();
    return () => {
      active = false;
    };
  }, [kind, mediaId, seasonParam, episodeParam]);

  const catalogItem: MobileCatalogItem | null = useMemo(() => {
    if (kind === "movie" && movieDetail) return movieToMobileItem(movieDetail);
    if (kind === "series" && seriesDetail) return seriesToMobileItem(seriesDetail);
    if (kind === "anime" && animeDetail) return animeToMobileItem(animeDetail);
    return null;
  }, [animeDetail, kind, movieDetail, seriesDetail]);

  const servers = kind === "anime" ? ANIME_SERVERS : MOVIE_TV_SERVERS;
  const mainServerCount =
    kind === "anime" ? ANIME_MAIN_COUNT : MOVIE_TV_MAIN_COUNT;

  const universalId = useMemo(() => {
    if (kind === "movie") return movieDetail?.imdb_code?.trim() || "";
    if (kind === "series") return seriesDetail?.imdb_id?.trim() || "";
    return animeDetail ? String(animeDetail.id) : mediaId;
  }, [animeDetail, kind, mediaId, movieDetail, seriesDetail]);

  // Fetch embed stream URL whenever watching + server/episode changes
  useEffect(() => {
    if (!isWatching) return;
    if (kind === "series" && !selectedSeriesEp) return;
    if (!universalId) return;
    if (skipNextServerFetchRef.current) {
      skipNextServerFetchRef.current = false;
      return;
    }

    let active = true;
    const isCamTitle = isCamResolution(catalogItem?.quality);
    const useCamScan =
      isCamTitle &&
      !manualServerPickRef.current &&
      autoSwitchedCountRef.current === 0;

    async function fetchStream() {
      try {
        let data: {
          success?: boolean;
          url?: string;
          serverIndex?: number;
          availableServerIndices?: number[];
          supportsSubtitles?: boolean;
          error?: string;
        } | null = null;

        if (useCamScan) {
          data = await selectBestCamEmbedServer({
            id: universalId,
            type: kind === "series" ? "tv" : kind,
            season: kind === "series" ? selectedSeriesEp?.season : undefined,
            episode:
              kind === "series"
                ? selectedSeriesEp?.number
                : kind === "anime"
                  ? selectedAnimeEp
                  : undefined,
            subLang,
          });
        } else {
          const params = new URLSearchParams({
            id: universalId,
            type: kind === "series" ? "tv" : kind,
            server: String(serverIdx),
          });
          if (kind === "series" && selectedSeriesEp) {
            params.set("season", String(selectedSeriesEp.season));
            params.set("episode", String(selectedSeriesEp.number));
          } else if (kind === "anime") {
            params.set("episode", String(selectedAnimeEp));
          }
          if (subLang) {
            params.set("sub", subLang);
          }
          const res = await fetch(`/api/universal?${params.toString()}`);
          data = (await res.json()) as {
            success?: boolean;
            url?: string;
            serverIndex?: number;
            availableServerIndices?: number[];
            supportsSubtitles?: boolean;
            error?: string;
          };
        }
        if (!active) return;

        if (data?.success && data.url) {
          autoSwitchedCountRef.current = 0;
          setEmbedTelemetry((prev) => ({
            key: embedTelemetryKey,
            exhausted: false,
            resolution: prev.key === embedTelemetryKey ? prev.resolution : undefined,
          }));
          if (useCamScan) {
            const mainOrder = Array.isArray(data.availableServerIndices)
              ? data.availableServerIndices.filter(
                  (i) => i >= 0 && i < mainServerCount
                )
              : [];
            setCamFailoverOrder(
              mainOrder.length > 0
                ? mainOrder
                : getCamMainServerOrder(kind === "series" ? "tv" : kind)
            );
            setCamFailoverActive(true);
            if (
              typeof data.serverIndex === "number" &&
              data.serverIndex !== serverIdx
            ) {
              skipNextServerFetchRef.current = true;
              setServerIdx(data.serverIndex);
            }
          } else if (autoSwitchServer && !manualServerPickRef.current) {
            const stdOrder = getStandardMainServerOrder(
              kind === "series" ? "tv" : kind
            ).filter((i) => i >= 0 && i < mainServerCount);
            setCamFailoverOrder(stdOrder);
            setCamFailoverActive(true);
          }
          setEmbedUrl(data.url);
          setStreamError(null);
          setSupportsSubtitles(Boolean(data.supportsSubtitles));
          if (catalogItem) {
            upsertContinueWatching({
              key: `${kind}:${catalogItem.id}`,
              id: catalogItem.id,
              kind,
              title: catalogItem.title,
              poster: catalogItem.poster,
              backdrop: catalogItem.backdrop,
              year: catalogItem.year,
              quality: catalogItem.quality,
              rating: catalogItem.rating,
              href: getMobileWatchHref(kind, catalogItem.id, {
                autoplay: true,
                season:
                  kind === "series" ? selectedSeriesEp?.season : undefined,
                episode:
                  kind === "series"
                    ? selectedSeriesEp?.number
                    : kind === "anime"
                      ? selectedAnimeEp
                      : undefined,
              }),
              subtitle:
                kind === "series" && selectedSeriesEp
                  ? `S${selectedSeriesEp.season} · E${selectedSeriesEp.number}`
                  : kind === "anime"
                    ? `Episode ${selectedAnimeEp}`
                    : catalogItem.year
                      ? String(catalogItem.year)
                      : "Movie",
              currentTime: 60,
              duration: 3600,
              progress: 12,
            });
          }
        } else {
          if (
            autoSwitchServer &&
            autoSwitchedCountRef.current < mainServerCount - 1 &&
            serverIdx + 1 < mainServerCount
          ) {
            autoSwitchedCountRef.current += 1;
            setServerIdx((i) => i + 1);
            return;
          }
          setEmbedUrl(null);
          setStreamError(data?.error || t("streamUnavailable"));
        }
      } catch {
        if (!active) return;
        if (
          autoSwitchServer &&
          autoSwitchedCountRef.current < mainServerCount - 1 &&
          serverIdx + 1 < mainServerCount
        ) {
          autoSwitchedCountRef.current += 1;
          setServerIdx((i) => i + 1);
          return;
        }
        setEmbedUrl(null);
        setStreamError(t("streamUnavailable"));
      } finally {
        if (active) setStreamLoading(false);
      }
    }

    void fetchStream();
    return () => {
      active = false;
    };
  }, [
    autoSwitchServer,
    catalogItem,
    embedTelemetryKey,
    isWatching,
    kind,
    mainServerCount,
    reloadNonce,
    selectedAnimeEp,
    selectedSeriesEp,
    serverIdx,
    subLang,
    t,
    universalId,
  ]);

  const beginStreamLoad = () => {
    setStreamLoading(true);
    setStreamError(null);
    setEmbedUrl(null);
  };

  const handleStartWatching = () => {
    autoSwitchedCountRef.current = 0;
    manualServerPickRef.current = false;
    beginStreamLoad();
    setIsWatching(true);
  };

  const handleSelectServer = (idx: number) => {
    autoSwitchedCountRef.current = 0;
    manualServerPickRef.current = true;
    setCamFailoverActive(false);
    setCamTooltipDismissed(true);
    setEmbedTelemetry({
      key: embedTelemetryKey,
      exhausted: false,
      resolution: undefined,
    });
    setServerIdx(idx);
    setShowServers(false);
    if (isWatching) {
      beginStreamLoad();
    } else {
      beginStreamLoad();
      setIsWatching(true);
    }
  };

  const isCamCatalogTitle = isCamResolution(catalogItem?.quality);

  const selectedAnimeEpisodeObj = useMemo(
    () => animeEpisodes.find((ep) => ep.number === selectedAnimeEp) ?? null,
    [animeEpisodes, selectedAnimeEp]
  );

  const liveResolutionSources = useMemo(() => {
    const embedOverride =
      detectedEmbedResolution !== undefined
        ? { embeddedResolution: detectedEmbedResolution }
        : {};
    if (kind === "movie" && movieDetail) {
      return resolveMovieResolutionSources(movieDetail, embedOverride);
    }
    if (kind === "series" && seriesDetail) {
      return resolveSeriesResolutionSources(seriesDetail, {
        torrents: selectedSeriesEp?.torrents,
        ...embedOverride,
      });
    }
    if (kind === "anime" && animeDetail) {
      const activeAnimeTorrents =
        selectedAnimeEpisodeObj?.torrents?.length
          ? selectedAnimeEpisodeObj.torrents
          : animeAllTorrents;
      return resolveAnimeResolutionSources(animeDetail, {
        torrents: activeAnimeTorrents,
        ...embedOverride,
      });
    }
    return { torrent: null, embedded: null, label: null };
  }, [
    animeAllTorrents,
    animeDetail,
    detectedEmbedResolution,
    kind,
    movieDetail,
    selectedAnimeEpisodeObj,
    selectedSeriesEp,
    seriesDetail,
  ]);

  useCamServerFailover({
    enabled: camFailoverActive && isWatching,
    type: kind === "series" ? "tv" : kind,
    resetKey: embedTelemetryKey,
    embedUrl,
    activeServerIndex: serverIdx,
    orderedServers: camFailoverOrder,
    iframeRef: embedIframeRef,
    timeoutMs: isCamCatalogTitle ? 4500 : 6000,
    onFailover: (nextIdx) => {
      autoSwitchedCountRef.current += 1;
      beginStreamLoad();
      setServerIdx(nextIdx);
    },
    onPlaybackReady: (detectedTier) => {
      setEmbedTelemetry((prev) => ({
        key: embedTelemetryKey,
        exhausted: false,
        resolution:
          detectedTier ??
          (prev.key === embedTelemetryKey ? prev.resolution : undefined) ??
          (isCamCatalogTitle
            ? "CAM"
            : parseResolutionTier(
                kind === "movie"
                  ? movieDetail?.embedded_quality
                  : kind === "series"
                    ? seriesDetail?.embedded_quality
                    : animeDetail?.embedded_quality
              ) ?? "HD"),
      }));
    },
    onResolutionDetected: (tier) => {
      setEmbedTelemetry({
        key: embedTelemetryKey,
        exhausted: false,
        resolution: tier,
      });
    },
    onFailoverExhausted: () => {
      setEmbedTelemetry({
        key: embedTelemetryKey,
        exhausted: true,
        resolution: null,
      });
    },
  });

  const handleSwitchNextServer = () => {
    const nextIdx = (serverIdx + 1) % servers.length;
    handleSelectServer(nextIdx);
  };

  const handleOpenServerPicker = () => {
    setCamTooltipDismissed(true);
    setShowServers(true);
    window.requestAnimationFrame(() => {
      serverSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const toggleAutoSwitch = () => {
    const next = !autoSwitchServer;
    setAutoSwitchServer(next);
    try {
      window.localStorage.setItem(AUTO_SWITCH_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  // Episode navigation helpers
  const seasonEpisodes = useMemo(() => {
    if (kind !== "series") return [];
    return seriesEpisodes.filter((ep) => ep.season === selectedSeason);
  }, [kind, selectedSeason, seriesEpisodes]);

  const currentSeriesIdx = useMemo(() => {
    if (!selectedSeriesEp) return -1;
    return seriesEpisodes.findIndex(
      (ep) =>
        ep.season === selectedSeriesEp.season &&
        ep.number === selectedSeriesEp.number
    );
  }, [selectedSeriesEp, seriesEpisodes]);

  const prevSeriesEp =
    currentSeriesIdx > 0 ? seriesEpisodes[currentSeriesIdx - 1] : null;
  const nextSeriesEp =
    currentSeriesIdx >= 0 && currentSeriesIdx < seriesEpisodes.length - 1
      ? seriesEpisodes[currentSeriesIdx + 1]
      : null;

  const animeEpisodeNumbers = useMemo(() => {
    if (animeEpisodes.length > 0) {
      return animeEpisodes.map((ep) => ep.number);
    }
    const count = Math.min(animeDetail?.episodes_count ?? 12, 100);
    return Array.from({ length: Math.max(1, count) }, (_, i) => i + 1);
  }, [animeDetail?.episodes_count, animeEpisodes]);

  const currentAnimeIdx = animeEpisodeNumbers.indexOf(selectedAnimeEp);
  const prevAnimeEp =
    currentAnimeIdx > 0 ? animeEpisodeNumbers[currentAnimeIdx - 1] : null;
  const nextAnimeEp =
    currentAnimeIdx >= 0 && currentAnimeIdx < animeEpisodeNumbers.length - 1
      ? animeEpisodeNumbers[currentAnimeIdx + 1]
      : null;

  const downloadableTorrents = useMemo(() => {
    if (kind !== "movie" || !movieDetail) return [];
    return getDownloadableTorrents(movieDetail.torrents);
  }, [kind, movieDetail]);

  const saved = catalogItem ? isSaved(catalogItem.id, catalogItem.kind) : false;

  const resumeItem = useMemo(() => {
    if (!catalogItem) return null;
    return (
      continueItems.find(
        (item) => item.key === `${kind}:${catalogItem.id}`
      ) ?? null
    );
  }, [catalogItem, continueItems, kind]);

  const castList = useMemo<CastEntry[]>(() => {
    if (kind === "movie" && Array.isArray(movieDetail?.cast)) {
      return movieDetail.cast
        .filter((c) => Boolean(c?.name))
        .map((c) => ({
          name: c.name,
          role: c.character_name,
          image: c.url_small_image,
        }));
    }
    if (kind === "series" && Array.isArray(seriesDetail?.cast)) {
      return seriesDetail.cast
        .filter((c) => Boolean(c?.name))
        .map((c) => ({
          name: c.name,
          role: c.character,
          image: c.image,
        }));
    }
    return [];
  }, [kind, movieDetail, seriesDetail]);

  const overview = stripHtml(
    kind === "movie"
      ? movieDetail?.description_full ||
          movieDetail?.summary ||
          movieDetail?.description_intro
      : kind === "series"
        ? seriesDetail?.summary
        : animeDetail?.synopsis
  );

  const kindLabel =
    kind === "series"
      ? t("seriesKind")
      : kind === "anime"
        ? t("animeKind")
        : t("movie");

  const runtimeLabel =
    kind === "movie"
      ? formatRuntime(movieDetail?.runtime)
      : kind === "series"
        ? formatRuntime(seriesDetail?.runtime)
        : (animeDetail?.duration || "").replace(/\s*per ep\.?/i, "").trim();

  const seeAllBaseHref =
    kind === "movie"
      ? "/mobile/movies"
      : kind === "series"
        ? "/mobile/series"
        : "/mobile/anime";
  const seeAllHref = buildGenreCatalogHref(
    seeAllBaseHref,
    kind,
    activeFilterGenre,
    catalogItem?.genres
  );

  const isPreBlurredYtsBg = (url?: string) =>
    Boolean(url && /\/assets\/images\/movies\/.*background/i.test(url));

  const playerPreviewUrl = useMemo(() => {
    if (!catalogItem) return "";
    if (kind === "movie" && movieDetail) {
      const candidates = [
        !isPreBlurredYtsBg(catalogItem.backdrop) ? catalogItem.backdrop : "",
        movieDetail.large_screenshot_image1,
        movieDetail.large_cover_image,
        catalogItem.backdrop,
        catalogItem.poster,
      ];
      return candidates.find((u): u is string => Boolean(u && u.trim())) || "";
    }
    const firstEpStill =
      kind === "series"
        ? seriesEpisodes[0]?.image
        : kind === "anime"
          ? animeEpisodes[0]?.image
          : "";
    const candidates = [catalogItem.backdrop, firstEpStill, catalogItem.poster];
    return candidates.find((u): u is string => Boolean(u && u.trim())) || "";
  }, [animeEpisodes, catalogItem, kind, movieDetail, seriesEpisodes]);

  // Always pick a distinct image for the blurred top background so it never duplicates the player bar.
  const pageBackdropUrl = useMemo(() => {
    if (backdropFailed || !catalogItem) return "";
    const normalizedPlayer = playerPreviewUrl.trim();
    const candidates: (string | undefined)[] =
      kind === "movie" && movieDetail
        ? [
            movieDetail.large_screenshot_image2,
            movieDetail.large_screenshot_image3,
            movieDetail.large_cover_image,
            movieDetail.medium_cover_image,
            movieDetail.large_screenshot_image1,
            movieDetail.background_image_original,
            catalogItem.poster,
          ]
        : [
            catalogItem.poster,
            kind === "series"
              ? seriesEpisodes[0]?.image
              : animeEpisodes[0]?.image,
            catalogItem.backdrop,
          ];
    return (
      candidates.find(
        (u): u is string =>
          Boolean(u && u.trim() && u.trim() !== normalizedPlayer)
      ) || ""
    );
  }, [
    animeEpisodes,
    backdropFailed,
    catalogItem,
    kind,
    movieDetail,
    playerPreviewUrl,
    seriesEpisodes,
  ]);

  const torrentDownloadDrawer =
    showDownloads && downloadableTorrents.length > 0 && movieDetail ? (
      <div
        ref={downloadsRef}
        className="w-full space-y-2 rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1230]/92 p-3"
      >
        {downloadableTorrents.slice(0, 5).map((tor) => {
          const torrentFileUrl = getTorrentDownloadUrl(tor);
          const magnet = getMagnetLink(movieDetail, tor);
          return (
            <div
              key={`${tor.hash}-${tor.quality}`}
              className="flex items-center justify-between gap-2 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#070E27] px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white">
                  {tor.quality || "HD"}{" "}
                  {tor.type ? `· ${tor.type.toUpperCase()}` : ""}
                </p>
                <p className="text-[11px] text-[#8E9FC9]">
                  {tor.size || "Torrent"}
                  {tor.seeds ? ` · ${tor.seeds} seeds` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {torrentFileUrl && (
                  <a
                    href={torrentFileUrl}
                    className="inline-flex min-h-[34px] items-center rounded-[var(--apk-radius-xs)] border-[1.7px] border-transparent bg-[#14B87A] px-2.5 text-[11px] font-extrabold text-[#041810]"
                  >
                    .torrent
                  </a>
                )}
                <a
                  href={magnet}
                  className="inline-flex min-h-[34px] items-center rounded-[var(--apk-radius-xs)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#162A6B] px-2.5 text-[11px] font-bold text-white"
                >
                  Magnet
                </a>
              </div>
            </div>
          );
        })}
      </div>
    ) : null;

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/mobile");
    }
  };

  const handleToggleDownloads = () => {
    setShowDownloads((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          downloadsRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      }
      return next;
    });
  };

  const showReadMore = overview.length > 155;
  const displayedOverview =
    showReadMore && !overviewExpanded
      ? `${overview.slice(0, 155).trimEnd()}...`
      : overview;

  const activeServerName = servers[serverIdx] || "Server";
  const activeIsMain = serverIdx < mainServerCount;
  const activeServerTag = activeIsMain
    ? SERVER_DESCRIPTORS[activeServerName]?.tag || "Online"
    : "Backup";
  const showMobileCamTooltip =
    (isCamCatalogTitle || embedFailoverExhausted) &&
    isWatching &&
    !showServers &&
    !camTooltipDismissed;

  const episodesSection =
    kind === "series" && seriesSeasons.length > 0
      ? (() => {
          const seriesFallbackImage =
            seriesDetail?.backdrop ||
            seriesDetail?.poster ||
            catalogItem?.backdrop ||
            catalogItem?.poster ||
            undefined;

          const seasonOptions: MobileSeasonOption[] = seriesSeasons.map((s) => ({
            key: s,
            label: `${t("season")} ${s}`,
            active: selectedSeason === s,
            onSelect: () => {
              setSelectedSeason(s);
              const first = seriesEpisodes.find((ep) => ep.season === s);
              if (first) {
                setSelectedSeriesEp(first);
                if (isWatching) beginStreamLoad();
              }
            },
          }));

          const episodeItems: MobileEpisodeItem[] = [...seasonEpisodes]
            .sort((a, b) => a.number - b.number)
            .map((ep) => {
              const runtimeMinutes = ep.runtime ?? seriesDetail?.runtime ?? null;
              return {
                key: ep.id,
                number: ep.number,
                title: ep.name || `Episode ${ep.number}`,
                subtitle: `Episode ${ep.number}`,
                meta: formatEpisodeAirDate(ep.airdate),
                duration:
                  runtimeMinutes && runtimeMinutes > 0
                    ? `${runtimeMinutes}m`
                    : undefined,
                image: ep.image || seriesFallbackImage,
                fallbackImage: seriesFallbackImage,
                active:
                  selectedSeriesEp?.season === ep.season &&
                  selectedSeriesEp?.number === ep.number,
                onSelect: () => {
                  setSelectedSeriesEp(ep);
                  beginStreamLoad();
                  setIsWatching(true);
                },
              };
            });

          return (
            <MobileEpisodeSelector
              heading={t("episodes")}
              seasons={seasonOptions}
              episodes={episodeItems}
              seasonAriaLabel="Select season"
            />
          );
        })()
      : kind === "anime"
        ? (() => {
            const animeFallbackImage =
              animeDetail?.backdrop ||
              animeDetail?.poster ||
              catalogItem?.backdrop ||
              catalogItem?.poster ||
              undefined;
            const durationMatch = animeDetail?.duration
              ? /(\d+)\s*min/i.exec(animeDetail.duration)
              : null;
            const episodeDuration = durationMatch
              ? `${durationMatch[1]}m`
              : undefined;

            const effectiveAnimeSeasons: AnimeSeasonOption[] =
              animeSeasons.length > 0
                ? animeSeasons
                : animeDetail
                  ? [
                      {
                        id: animeDetail.id,
                        seasonNumber: 1,
                        title: animeDetail.title,
                        episodesCount: animeEpisodeNumbers.length,
                        year: animeDetail.year,
                        isCurrent: true,
                      },
                    ]
                  : [];

            const seasonOptions: MobileSeasonOption[] =
              effectiveAnimeSeasons.map((s) => {
                const active = String(s.id) === String(animeDetail?.id);
                return {
                  key: s.id,
                  label: `${t("season")} ${s.seasonNumber}`,
                  subtitle: s.title,
                  active,
                  onSelect: () => {
                    if (!active) {
                      router.push(getMobileWatchHref("anime", s.id));
                    }
                  },
                };
              });

            const episodeItems: MobileEpisodeItem[] = animeEpisodeNumbers.map(
              (num) => {
                const epObj = animeEpisodes.find((e) => e.number === num);
                const hasDirectStream = (epObj?.torrents?.length ?? 0) > 0;
                return {
                  key: num,
                  number: num,
                  title: epObj?.title || `Episode ${num}`,
                  subtitle: `Episode ${num}`,
                  meta: hasDirectStream
                    ? `${epObj!.torrents[0].quality} · ${epObj!.torrents[0].seeds}s`
                    : "On demand",
                  duration: episodeDuration,
                  badge: epObj?.filler ? "Filler" : undefined,
                  image: epObj?.image || animeFallbackImage,
                  fallbackImage: animeFallbackImage,
                  active: selectedAnimeEp === num,
                  onSelect: () => {
                    setSelectedAnimeEp(num);
                    beginStreamLoad();
                    setIsWatching(true);
                  },
                };
              }
            );

            return (
              <MobileEpisodeSelector
                heading={t("episodes")}
                seasons={seasonOptions}
                episodes={episodeItems}
                seasonAriaLabel="Select anime season"
              />
            );
          })()
        : null;

  return (
    <MobileShell hideHeader activeBottomTab="home">
      {error && !catalogItem ? (
        <div className="pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t("back")}
            className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] cursor-pointer"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <div className="apk-card mt-6 rounded-[var(--apk-radius-lg)] p-8 text-center">
            <p className="text-sm font-bold text-red-200">{error}</p>
            <Link
              href="/mobile"
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 text-sm font-bold text-white"
            >
              {t("home")}
            </Link>
          </div>
        </div>
      ) : loading && !catalogItem ? (
        <div className="space-y-4 pt-[max(0.9rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <div className="h-11 w-11 rounded-[var(--apk-radius-sm)] bg-[#162456] animate-pulse" />
            <div className="flex gap-2">
              <div className="h-11 w-11 rounded-[var(--apk-radius-sm)] bg-[#162456] animate-pulse" />
              <div className="h-11 w-11 rounded-[var(--apk-radius-sm)] bg-[#162456] animate-pulse" />
            </div>
          </div>
          <div className="h-7 w-2/3 rounded-lg bg-[#162456] animate-pulse" />
          <div className="aspect-video w-full rounded-[var(--apk-radius-lg)] bg-[#121D45] animate-pulse" />
          <div className="h-[64px] w-full rounded-[var(--apk-radius-lg)] bg-[#121D45] animate-pulse" />
        </div>
      ) : (
        <div ref={playerTopRef} className="space-y-4">
          {/* Full-bleed Blurred Backdrop Header + Player + Server */}
          <div className="relative -mx-4 -mt-3 overflow-hidden px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-1">
            {pageBackdropUrl ? (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[360px] overflow-hidden opacity-60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pageBackdropUrl}
                  alt=""
                  aria-hidden="true"
                  onError={() => setBackdropFailed(true)}
                  className="h-full w-full object-cover object-top blur-[14px] scale-[1.1]"
                  style={{
                    maskImage:
                      "linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0) 100%)",
                    WebkitMaskImage:
                      "linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0) 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(5,9,30,0.34) 0%, rgba(5,9,30,0.58) 58%, #05091e 100%)",
                  }}
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[340px]"
                style={{
                  background:
                    "radial-gradient(ellipse 90% 60% at 50% 10%, rgba(46,107,255,0.22) 0%, rgba(5,9,30,0) 75%)",
                }}
              />
            )}

            {/* Top Action Bar: Back | Save + Download + Tutorial */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBack}
                aria-label={t("back")}
                className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] transition-transform active:scale-95 cursor-pointer"
              >
                <BackIcon className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                {catalogItem && (
                  <button
                    type="button"
                    onClick={() => toggleSaved(catalogItem)}
                    aria-label={saved ? t("savedLabel") : t("save")}
                    aria-pressed={saved}
                    className={`flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] transition-all active:scale-95 cursor-pointer ${
                      saved
                        ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                        : "apk-glass-icon-btn"
                    }`}
                  >
                    <BookmarkIcon filled={saved} className="h-[19px] w-[19px]" />
                  </button>
                )}

                {downloadableTorrents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleDownloads}
                    aria-label={t("downloadTorrent")}
                    aria-expanded={showDownloads}
                    className={`flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] transition-all active:scale-95 cursor-pointer ${
                      showDownloads
                        ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                        : "apk-glass-icon-btn"
                    }`}
                  >
                    <DownloadIcon className="h-[19px] w-[19px]" />
                  </button>
                )}

                <Link
                  href="/mobile/instructions"
                  aria-label={t("instructions")}
                  title={t("instructionsTitle")}
                  className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] transition-transform active:scale-95"
                >
                  <GlobeIcon className="h-[19px] w-[19px]" />
                </Link>
              </div>
            </div>

            {/* Left-Aligned Title, Metadata & Genre Header */}
            {catalogItem && (
              <div className="relative z-10 mt-4">
                <h1 className="font-[family-name:var(--font-poppins)] text-[25px] font-extrabold leading-[1.15] tracking-[-0.02em] text-white">
                  {catalogItem.title}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-[#D6E1FA]">
                  {catalogItem.rating > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-white">
                      <StarIcon className="h-3.5 w-3.5 text-[#F5B724]" />
                      <span>{catalogItem.rating.toFixed(1)}</span>
                    </span>
                  )}

                  {catalogItem.year > 0 && <span>{catalogItem.year}</span>}

                  <span className="text-white/25" aria-hidden="true">
                    |
                  </span>
                  <span>{kindLabel}</span>

                  {runtimeLabel && (
                    <>
                      <span className="text-white/25" aria-hidden="true">
                        |
                      </span>
                      <span>{runtimeLabel}</span>
                    </>
                  )}

                  <ResolutionBadge
                    torrentQuality={liveResolutionSources.torrent}
                    embeddedQuality={liveResolutionSources.embedded}
                    size="sm"
                  />
                </div>

                {catalogItem.genres.length > 0 && (
                  <p className="mt-1.5 text-[12.5px] font-medium text-[#92A3CC]">
                    {catalogItem.genres.slice(0, 3).join(", ")}
                  </p>
                )}
              </div>
            )}

            {/* Unified Interactive Player Card (Preview / Loading / Error / Live Embed) */}
            <section aria-label="Video player" className="relative z-10 mt-4 space-y-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#050918]">
                {!isWatching ? (
                  <button
                    type="button"
                    onClick={handleStartWatching}
                    aria-label={t("watchNow")}
                    className="group relative flex h-full w-full items-center justify-center text-left cursor-pointer"
                  >
                    {playerPreviewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={playerPreviewUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-active:scale-[1.02]"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-br from-[#162966] via-[#0B1434] to-[#050918]"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/25 to-black/80"
                    />

                    {/* Top-left Resume pill (only when saved progress exists) */}
                    {resumeItem && resumeItem.currentTime > 0 && (
                      <span className="absolute top-3 left-3 rounded-[var(--apk-radius-xs)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                        Resume · {formatClock(resumeItem.currentTime)}
                      </span>
                    )}

                    {/* Top-right Quality pill */}
                    <ResolutionBadge
                      torrentQuality={liveResolutionSources.torrent}
                      embeddedQuality={liveResolutionSources.embedded}
                      size="sm"
                      className="absolute top-3 right-3 backdrop-blur-md"
                    />

                    {/* Center Circular Play CTA */}
                    <span className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[#3568FF] text-white ring-8 ring-[#3568FF]/20 transition-transform group-active:scale-95">
                      <PlayIcon className="ml-0.5 h-7 w-7" />
                    </span>

                    {/* Bottom Progress Bar (only when resume progress exists) */}
                    {resumeItem && resumeItem.duration > 0 && (
                      <div className="absolute inset-x-3 bottom-3 z-10">
                        <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                          <div
                            className="h-full rounded-full bg-[#3568FF]"
                            style={{
                              width: `${Math.min(100, Math.max(4, resumeItem.progress || 10))}%`,
                            }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold tabular-nums text-[#DCE6FF]">
                          <span>
                            {formatClock(resumeItem.currentTime)} /{" "}
                            {formatClock(resumeItem.duration)}
                          </span>
                          <ResolutionBadge
                            torrentQuality={liveResolutionSources.torrent}
                            embeddedQuality={liveResolutionSources.embedded}
                            size="xs"
                          />
                        </div>
                      </div>
                    )}
                  </button>
                ) : streamLoading ? (
                  /* LOADING STATE */
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#050918] px-5 text-center">
                    <div className="h-11 w-11 animate-spin rounded-full border-2 border-white/15 border-t-white" />
                    <p className="text-[13px] font-medium text-[#9EB0DC]">
                      {t("connecting", { server: activeServerName })}
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenServerPicker}
                      className="text-[12.5px] font-bold text-[#6B9BFF] active:opacity-75 cursor-pointer"
                    >
                      Taking long? Switch server
                    </button>
                  </div>
                ) : streamError || !embedUrl ? (
                  /* ERROR STATE */
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#070C20] px-5 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] border border-[#F5B724]/35 bg-[#F5B724]/10 text-[#F5B724]">
                      <AlertTriangleIcon className="h-5 w-5" />
                    </span>
                    <p className="font-[family-name:var(--font-poppins)] text-[15px] font-extrabold text-white">
                      Couldn&apos;t load this stream
                    </p>
                    <p className="text-[12px] text-[#8E9FC9]">
                      {activeServerName} isn&apos;t responding.
                    </p>
                    <div className="mt-1 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setReloadNonce((n) => n + 1);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 text-[13px] font-bold text-white active:bg-[#2A5CE6] cursor-pointer"
                      >
                        <RefreshIcon className="h-3.5 w-3.5" />
                        <span>{t("retry")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSwitchNextServer}
                        className="apk-neutral-btn inline-flex min-h-[40px] items-center rounded-[var(--apk-radius-sm)] px-4 text-[13px] font-bold cursor-pointer"
                      >
                        Switch server
                      </button>
                    </div>
                  </div>
                ) : (
                  /* LIVE STREAM EMBED */
                  <>
                    <iframe
                      ref={embedIframeRef}
                      key={`${embedUrl}-${reloadNonce}`}
                      src={embedUrl}
                      title={catalogItem?.title || "Stream Player"}
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      referrerPolicy="no-referrer"
                      className="h-full w-full border-0"
                    />
                    <EmbedServerHint
                      servers={servers}
                      mainServerCount={mainServerCount}
                      selectedServer={serverIdx}
                      disabled={streamLoading}
                      onSelectServer={handleSelectServer}
                      onReload={() => {
                        beginStreamLoad();
                        setReloadNonce((n) => n + 1);
                      }}
                      embedKey={`${embedUrl}-${reloadNonce}`}
                      playbackConfirmed={!streamLoading && !streamError}
                      isCam={false}
                      showSwitchServerTip={false}
                      onSeeAll={handleOpenServerPicker}
                    />
                  </>
                )}
              </div>

              {/* Episode quick navigation bar (Series & Anime when watching) */}
              {isWatching && (kind === "series" || kind === "anime") && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-xs font-extrabold text-[#19CC88]">
                    {kind === "series" && selectedSeriesEp
                      ? `S${selectedSeriesEp.season} · E${selectedSeriesEp.number}${selectedSeriesEp.name ? ` — ${selectedSeriesEp.name}` : ""}`
                      : `EP ${selectedAnimeEp}`}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {kind === "series" && prevSeriesEp && (
                      <button
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setSelectedSeason(prevSeriesEp.season);
                          setSelectedSeriesEp(prevSeriesEp);
                        }}
                        className="apk-icon-btn min-h-[36px] rounded-[var(--apk-radius-sm)] px-2.5 text-xs font-bold cursor-pointer"
                      >
                        {t("prevEpisode")}
                      </button>
                    )}
                    {kind === "series" && nextSeriesEp && (
                      <button
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setSelectedSeason(nextSeriesEp.season);
                          setSelectedSeriesEp(nextSeriesEp);
                        }}
                        className="min-h-[36px] rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
                      >
                        {t("nextEpisode")}
                      </button>
                    )}
                    {kind === "anime" && prevAnimeEp !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setSelectedAnimeEp(prevAnimeEp);
                        }}
                        className="apk-icon-btn min-h-[36px] rounded-[var(--apk-radius-sm)] px-2.5 text-xs font-bold cursor-pointer"
                      >
                        {t("prevEpisode")}
                      </button>
                    )}
                    {kind === "anime" && nextAnimeEp !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setSelectedAnimeEp(nextAnimeEp);
                        }}
                        className="min-h-[36px] rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
                      >
                        {t("nextEpisode")}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Torrent Downloads Drawer (toggled from top-bar Download button) */}
              {torrentDownloadDrawer}

              {/* Compact Server Bar + Rich Server Picker */}
              <div
                ref={serverSectionRef}
                className="rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0B122C]/92 p-2"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCamTooltipDismissed(true);
                      setShowServers((v) => !v);
                    }}
                    aria-expanded={showServers}
                    aria-label={`Server: ${activeServerName}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-[var(--apk-radius-sm)] px-2.5 py-1.5 text-left transition-colors active:bg-white/[0.04] cursor-pointer"
                  >
                    {streamLoading ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/15">
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F5B724] border-t-transparent"
                        />
                      </span>
                    ) : streamError ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/15">
                        <AlertTriangleIcon className="h-3.5 w-3.5 text-[#F5B724]" />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          activeIsMain ? "bg-[#19CC88]/18" : "bg-[#F5B724]/18"
                        }`}
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            activeIsMain ? "bg-[#19CC88]" : "bg-[#F5B724]"
                          }`}
                        />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold leading-tight text-[#8E9FC9]">
                        {streamLoading
                          ? t("connecting", { server: activeServerName })
                          : streamError
                            ? "Server unavailable"
                            : "Server"}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <p className="truncate font-[family-name:var(--font-poppins)] text-[15.5px] font-extrabold leading-tight tracking-[-0.01em] text-white">
                          {activeServerName}
                        </p>
                        <span
                          className={`shrink-0 rounded-[6px] border px-2 py-0.5 text-[10px] font-bold leading-none ${
                            activeIsMain
                              ? "border-[#19CC88]/35 bg-[#19CC88]/12 text-[#35E0A1]"
                              : "border-[#F5B724]/35 bg-[#F5B724]/12 text-[#F7CA63]"
                          }`}
                        >
                          {activeServerTag}
                        </span>
                      </div>
                    </div>

                    {!showServers && (
                      <span className="shrink-0 rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#15255C]/75 px-2.5 py-1 text-[10.5px] font-bold tracking-tight text-[#A9C4FF]">
                        Click here
                      </span>
                    )}

                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-[#9DB0DB] transition-transform duration-200 ${
                        showServers ? "rotate-180" : ""
                      }`}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      beginStreamLoad();
                      setIsWatching(true);
                      setReloadNonce((n) => n + 1);
                    }}
                    aria-label={t("reloadPlayer")}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] apk-icon-btn transition-all active:scale-95 cursor-pointer"
                  >
                    <RefreshIcon className="h-[19px] w-[19px]" />
                  </button>
                </div>

                {/* CAM Server Switcher Pop-up Tooltip (upward arrow directed at Server button) */}
                {showMobileCamTooltip && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="relative mt-2 flex items-center gap-2 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E1630]/95 px-3 py-2 text-left shadow-[0_10px_24px_rgba(0,0,0,0.65)] backdrop-blur-md"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-[5px] left-8 h-2.5 w-2.5 rotate-45 border-l-[1.7px] border-t-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E1630]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCamTooltipDismissed(true);
                        setShowServers(true);
                      }}
                      className="min-w-0 flex-1 text-left text-[11.5px] leading-snug text-slate-200 cursor-pointer"
                    >
                      No video showing or no stream?{" "}
                      <strong className="font-semibold text-[#7CA8FF] underline decoration-[#7CA8FF]/50 underline-offset-2">
                        Click here to switch servers.
                      </strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCamTooltipDismissed(true)}
                      aria-label="Dismiss tip"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 active:bg-white/10 active:text-white cursor-pointer"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  </div>
                )}

                {/* Expanded Server Picker ("Choose server" list + Auto-switch toggle) */}
                {showServers && (
                  <div className="mt-2 border-t border-white/[0.08] px-2 pt-3 pb-1.5">
                    <div className="flex items-center justify-between">
                      <p className="font-[family-name:var(--font-poppins)] text-[14px] font-extrabold text-white">
                        Choose server
                      </p>
                      <span className="text-[11.5px] font-medium text-[#8E9FC9]">
                        {servers.length} available
                      </span>
                    </div>

                    {/* Main Server Radio Rows */}
                    <div className="mt-2 divide-y divide-white/[0.07]">
                      {servers.slice(0, mainServerCount).map((name, idx) => {
                        const active = serverIdx === idx;
                        const info = SERVER_DESCRIPTORS[name] ?? {
                          meta: "1080p · Main server",
                          tag: "Online",
                        };
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => handleSelectServer(idx)}
                            aria-pressed={active}
                            className="flex w-full items-center gap-3 py-3 text-left active:opacity-80 cursor-pointer"
                          >
                            <span
                              aria-hidden="true"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#19CC88]/18"
                            >
                              <span className="h-2.5 w-2.5 rounded-full bg-[#19CC88]" />
                            </span>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-bold text-white">
                                {name}
                              </p>
                              <p className="text-[11.5px] text-[#8E9FC9]">
                                {info.meta}
                              </p>
                            </div>

                            <span className="shrink-0 rounded-[6px] border border-[#19CC88]/35 bg-[#19CC88]/12 px-2 py-0.5 text-[10.5px] font-bold text-[#35E0A1]">
                              {info.tag}
                            </span>

                            <span
                              aria-hidden="true"
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                active
                                  ? "border-[#4B82FF]"
                                  : "border-white/25"
                              }`}
                            >
                              {active && (
                                <span className="h-2.5 w-2.5 rounded-full bg-[#4B82FF]" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Alternative / Backup Servers */}
                    {servers.length > mainServerCount && (
                      <div className="border-t border-white/[0.08] pt-2.5">
                        <button
                          type="button"
                          onClick={() => setShowAltServers((v) => !v)}
                          aria-expanded={showAltServers}
                          className="flex w-full items-center justify-between py-1 text-[12.5px] font-bold text-[#DCE6FF] cursor-pointer"
                        >
                          <span>{t("altServers")}</span>
                          <ChevronRightIcon
                            className={`h-4 w-4 text-[#8E9FC9] transition-transform ${
                              showAltServers ? "rotate-90" : ""
                            }`}
                          />
                        </button>

                        {showAltServers && (
                          <div className="mt-1 divide-y divide-white/[0.07]">
                            {servers.slice(mainServerCount).map((name, offset) => {
                              const idx = mainServerCount + offset;
                              const active = serverIdx === idx;
                              return (
                                <button
                                  key={name}
                                  type="button"
                                  onClick={() => handleSelectServer(idx)}
                                  aria-pressed={active}
                                  className="flex w-full items-center gap-3 py-2.5 text-left active:opacity-80 cursor-pointer"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/18"
                                  >
                                    <span className="h-2.5 w-2.5 rounded-full bg-[#F5B724]" />
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13.5px] font-bold text-white">
                                      {name}
                                    </p>
                                    <p className="text-[11px] text-[#8E9FC9]">
                                      {t("altServersHint")}
                                    </p>
                                  </div>

                                  <span className="shrink-0 rounded-[6px] border border-[#F5B724]/35 bg-[#F5B724]/12 px-2 py-0.5 text-[10px] font-bold text-[#F7CA63]">
                                    Backup
                                  </span>

                                  <span
                                    aria-hidden="true"
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                      active
                                        ? "border-[#4B82FF]"
                                        : "border-white/25"
                                    }`}
                                  >
                                    {active && (
                                      <span className="h-2.5 w-2.5 rounded-full bg-[#4B82FF]" />
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Auto-switch toggle */}
                    <button
                      type="button"
                      onClick={toggleAutoSwitch}
                      role="switch"
                      aria-checked={autoSwitchServer}
                      className="mt-2.5 flex w-full items-center justify-between gap-3 border-t border-white/[0.08] pt-3 pb-1 text-left cursor-pointer"
                    >
                      <span className="text-[13px] font-bold text-white">
                        Auto-switch if a server fails
                      </span>
                      <span
                        className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors ${
                          autoSwitchServer ? "bg-[#3568FF]" : "bg-[#1B2752]"
                        }`}
                      >
                        <span
                          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white transition-transform ${
                            autoSwitchServer ? "translate-x-[24px]" : "translate-x-[4px]"
                          }`}
                        />
                      </span>
                    </button>

                    {/* Subtitle Language Strip (when supported by active server) */}
                    {supportsSubtitles && (
                      <div className="mt-2.5 border-t border-white/[0.08] pt-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#93A4CE]">
                          {t("subtitleLang")}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {SUBTITLE_CHOICES.map((opt) => (
                            <button
                              key={opt.code}
                              type="button"
                              onClick={() => {
                                setSubLang(opt.code);
                                try {
                                  window.localStorage.setItem(
                                    SUBTITLE_LANG_KEY,
                                    opt.code
                                  );
                                } catch {
                                  // Ignore
                                }
                              }}
                              className={`min-h-[30px] rounded-[var(--apk-radius-xs)] border-[1.7px] px-2.5 text-[11px] font-extrabold cursor-pointer ${
                                subLang === opt.code
                                  ? "border-transparent bg-[#3568FF] text-white"
                                  : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Episodes right after Server bar for Series/Anime */}
          {episodesSection}

          {/* Overview */}
          {overview && (
            <section className="relative z-10">
              <h2 className="font-[family-name:var(--font-poppins)] text-[16px] font-extrabold tracking-[-0.01em] text-white">
                {t("overview")}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#B8C6E8]">
                {displayedOverview}
                {showReadMore && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={() => setOverviewExpanded((v) => !v)}
                      className="inline text-[13px] font-bold text-[#6B9BFF] active:opacity-75 cursor-pointer"
                    >
                      {overviewExpanded ? "Show less" : "Read more"}
                    </button>
                  </>
                )}
              </p>
            </section>
          )}

          {/* Cast */}
          {castList.length > 0 && (
            <section className="relative z-10">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold tracking-[-0.01em] text-white">
                  {t("cast")}
                </h2>
                {castList.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCast((v) => !v)}
                    className="apk-see-all-pill inline-flex min-h-[32px] items-center px-3.5 text-[12px] font-bold active:opacity-75 transition-opacity cursor-pointer"
                  >
                    {showAllCast ? "Show less" : t("seeAll")}
                  </button>
                )}
              </div>

              <div
                className={
                  showAllCast
                    ? "grid grid-cols-4 gap-3"
                    : "apk-no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1"
                }
              >
                {(showAllCast ? castList : castList.slice(0, 8)).map(
                  (actor, idx) => (
                    <div
                      key={`${actor.name}-${idx}`}
                      className={`flex flex-col items-center text-center ${
                        showAllCast ? "min-w-0" : "w-[68px] shrink-0"
                      }`}
                    >
                      <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#131F48] text-[#8FA4D6]">
                        {actor.image && !failedCastImages[actor.image] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={actor.image}
                            alt={actor.name}
                            loading="lazy"
                            onError={() =>
                              setFailedCastImages((prev) => ({
                                ...prev,
                                [actor.image!]: true,
                              }))
                            }
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            className="h-6 w-6"
                          >
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                        )}
                      </div>
                      <p className="mt-1.5 w-full truncate text-[11.5px] font-bold text-[#DCE6FF]">
                        {actor.name}
                      </p>
                    </div>
                  )
                )}
              </div>
            </section>
          )}

          {/* More like this */}
          {suggestions.length > 0 && (
            <section className="relative z-10 pt-1">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold tracking-[-0.01em] text-white">
                  More like this
                </h2>
                <Link
                  href={seeAllHref}
                  className="apk-see-all-pill inline-flex min-h-[32px] items-center gap-1 px-3.5 text-[12px] font-bold active:opacity-75 transition-opacity"
                >
                  <span>{t("seeAll")}</span>
                  <ChevronRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
              <HorizontalCarousel ariaLabel="More like this">
                {suggestions.map((item) => (
                  <PosterCard
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    variant="carousel-lg"
                    showRating
                    fromGenre={
                      activeFilterGenre && activeFilterGenre !== "All"
                        ? activeFilterGenre
                        : undefined
                    }
                  />
                ))}
              </HorizontalCarousel>
            </section>
          )}
        </div>
      )}
    </MobileShell>
  );
}
