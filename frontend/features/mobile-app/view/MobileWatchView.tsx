"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { upsertContinueWatching } from "@/lib/continueWatching";
import { getDownloadableTorrents, getMagnetLink, getTorrentDownloadUrl } from "@/lib/torrent";
import type { AnimeDetailResponse, AnimeEpisode, AnimeSeasonOption, AnimeShow } from "@/types/anime";
import type { Movie, MovieDetailResponse } from "@/types/movie";
import type { SeriesDetailResponse, SeriesEpisode, SeriesShow } from "@/types/series";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  animeToMobileItem,
  getMobileWatchHref,
  getPosterFallbackGradient,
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
  PlayIcon,
  RefreshIcon,
  ServerIcon,
  ShareIcon,
} from "./MobileIcons";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";
import RatingRing from "./RatingRing";

const MOVIE_TV_MAIN_COUNT = 4;
const MOVIE_TV_SERVERS = [
  "BingeAPI",
  "VidPro",
  "EmbedWave",
  "VidLink",
  "VidFast",
  "CineSrc",
  "VidRock",
  "VixSrc",
  "Vidora",
] as const;

const ANIME_MAIN_COUNT = 5;
const ANIME_SERVERS = [
  "MegaPlay Sub",
  "BingeAPI",
  "VidPro",
  "EmbedWave",
  "MegaPlay Dub",
  "CineSrc",
  "VidNest",
] as const;

const SUBTITLE_LANG_KEY = "arvlflix_tv_sub_lang";
const SUBTITLE_CHOICES = [
  { code: "en", label: "EN" },
  { code: "tl", label: "TL" },
  { code: "es", label: "ES" },
  { code: "ko", label: "KO" },
  { code: "ja", label: "JA" },
  { code: "off", label: "Off" },
] as const;

function stripHtml(text?: string): string {
  if (!text) return "";
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function formatRuntime(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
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

interface MobileWatchViewProps {
  kind: MobileMediaKind;
  mediaId: string;
}

export default function MobileWatchView({ kind, mediaId }: MobileWatchViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useMobileLang();
  const { isSaved, toggleSaved } = useMobileSaved();

  const autoplayParam = searchParams.get("autoplay") === "1";
  const seasonParam = Number(searchParams.get("season") || "0");
  const episodeParam = Number(searchParams.get("episode") || "0");

  // Detail state
  const [movieDetail, setMovieDetail] = useState<Movie | null>(() =>
    kind === "movie" ? readCachedMovie(mediaId) : null
  );
  const [suggestions, setSuggestions] = useState<MobileCatalogItem[]>([]);
  const [seriesDetail, setSeriesDetail] = useState<SeriesShow | null>(() =>
    kind === "series" ? readCachedSeries(mediaId) : null
  );
  const [seriesEpisodes, setSeriesEpisodes] = useState<SeriesEpisode[]>([]);
  const [seriesSeasons, setSeriesSeasons] = useState<number[]>([]);
  const [animeDetail, setAnimeDetail] = useState<AnimeShow | null>(null);
  const [animeEpisodes, setAnimeEpisodes] = useState<AnimeEpisode[]>([]);
  const [animeSeasons, setAnimeSeasons] = useState<AnimeSeasonOption[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [overviewExpanded, setOverviewExpanded] = useState(false);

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

  // Player state
  const [isWatching, setIsWatching] = useState<boolean>(autoplayParam);
  const [serverIdx, setServerIdx] = useState<number>(0);
  const [showAltServers, setShowAltServers] = useState<boolean>(false);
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
  const [streamLoading, setStreamLoading] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const playerTopRef = useRef<HTMLDivElement | null>(null);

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
          setAnimeDetail(data.anime);
          const eps = Array.isArray(data.episodes) ? data.episodes : [];
          setAnimeEpisodes(eps);
          setAnimeSeasons(Array.isArray(data.seasons) ? data.seasons : []);
          const initialEp =
            episodeParam > 0
              ? episodeParam
              : eps[0]?.number ?? 1;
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

  // Normalized item for Header, Hero, Save button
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

    let active = true;

    async function fetchStream() {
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

      try {
        const res = await fetch(`/api/universal?${params.toString()}`);
        const data = (await res.json()) as {
          success?: boolean;
          url?: string;
          supportsSubtitles?: boolean;
          error?: string;
        };
        if (!active) return;

        if (data?.success && data.url) {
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
          setEmbedUrl(null);
          setStreamError(data?.error || t("streamUnavailable"));
        }
      } catch {
        if (active) {
          setEmbedUrl(null);
          setStreamError(t("streamUnavailable"));
        }
      } finally {
        if (active) setStreamLoading(false);
      }
    }

    void fetchStream();
    return () => {
      active = false;
    };
  }, [
    catalogItem,
    isWatching,
    kind,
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
    beginStreamLoad();
    setIsWatching(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  const seeAllHref =
    kind === "movie"
      ? "/mobile/movies"
      : kind === "series"
        ? "/mobile/series"
        : "/mobile/anime";

  const isPreBlurredYtsBg = (url?: string) =>
    Boolean(url && /\/assets\/images\/movies\/.*background/i.test(url));

  const backdropUrl = useMemo(() => {
    if (backdropFailed || !catalogItem) return "";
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
    return catalogItem.backdrop || catalogItem.poster || "";
  }, [backdropFailed, catalogItem, kind, movieDetail]);

  const heroPosterUrl =
    kind === "movie" && movieDetail?.large_cover_image
      ? movieDetail.large_cover_image
      : catalogItem?.poster || "";

  const runtimeLabel =
    kind === "movie"
      ? formatRuntime(movieDetail?.runtime)
      : kind === "series"
        ? formatRuntime(seriesDetail?.runtime)
        : (animeDetail?.duration || "").replace(/\s*per ep\.?/i, "").trim();

  const metaPrimaryLine = [
    catalogItem?.year && catalogItem.year > 0 ? String(catalogItem.year) : "",
    runtimeLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  const torrentDownloadDrawer =
    showDownloads && downloadableTorrents.length > 0 && movieDetail ? (
      <div className="mt-3 w-full space-y-2 rounded-[16px] border border-[#1D2B5B] bg-[#0A1230]/90 p-3">
        {downloadableTorrents.slice(0, 5).map((tor) => {
          const torrentFileUrl = getTorrentDownloadUrl(tor);
          const magnet = getMagnetLink(movieDetail, tor);
          return (
            <div
              key={`${tor.hash}-${tor.quality}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#243468] bg-[#070E27] px-3 py-2.5"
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
                    className="inline-flex min-h-[34px] items-center rounded-lg bg-[#14B87A] px-2.5 text-[11px] font-extrabold text-[#041810]"
                  >
                    .torrent
                  </a>
                )}
                <a
                  href={magnet}
                  className="inline-flex min-h-[34px] items-center rounded-lg border border-[#2E6BFF] bg-[#162A6B] px-2.5 text-[11px] font-bold text-white"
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

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = catalogItem?.title || "ArvlFlix";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 1800);
      }
    } catch {
      // Ignore cancelled share or clipboard errors
    }
  };

  const showReadMore = overview.length > 220;
  const displayedOverview =
    showReadMore && !overviewExpanded
      ? `${overview.slice(0, 220).trimEnd()}...`
      : overview;

  const episodesSection =
    kind === "series" && seriesSeasons.length > 0 ? (
      <section className="apk-card rounded-[18px] p-3">
        <h2 className="font-[family-name:var(--font-poppins)] text-[15px] font-extrabold text-white">
          {t("episodes")}
        </h2>

        {/* Season Strip */}
        <div className="apk-no-scrollbar -mx-3 mt-2 flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5">
          {seriesSeasons.map((s) => {
            const active = selectedSeason === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSelectedSeason(s)}
                aria-pressed={active}
                className={`min-h-[32px] shrink-0 rounded-full border px-3 text-[11.5px] font-bold cursor-pointer ${
                  active
                    ? "border-white bg-[#2E6BFF] text-white"
                    : "border-[#27386E] bg-[#0D1638] text-[#A6B6DF]"
                }`}
              >
                {t("season")} {s}
              </button>
            );
          })}
        </div>

        {/* Episode List */}
        <div className="mt-2 max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
          {seasonEpisodes.map((ep) => {
            const isCurrent =
              selectedSeriesEp?.season === ep.season &&
              selectedSeriesEp?.number === ep.number;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  beginStreamLoad();
                  setSelectedSeriesEp(ep);
                  setIsWatching(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`flex w-full items-center gap-2.5 rounded-[12px] border p-2 text-left transition-colors cursor-pointer ${
                  isCurrent && isWatching
                    ? "border-[#14B87A] bg-[#0E2B2A]"
                    : "border-[#1D2B5B] bg-[#0A112E] active:bg-[#142052]"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                    isCurrent && isWatching
                      ? "bg-[#14B87A] text-[#041810]"
                      : "bg-[#121F4E] text-[#C6D6FF]"
                  }`}
                >
                  E{ep.number}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold leading-tight text-white">
                    {ep.name || `Episode ${ep.number}`}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-tight text-[#8D9EC8]">
                    {ep.airdate || ""}
                    {ep.runtime ? ` · ${ep.runtime}m` : ""}
                  </p>
                </div>
                <PlayIcon className="h-3.5 w-3.5 shrink-0 text-[#19CC88]" />
              </button>
            );
          })}
        </div>
      </section>
    ) : kind === "anime" ? (
      <section className="apk-card rounded-[18px] p-3">
        <h2 className="font-[family-name:var(--font-poppins)] text-[15px] font-extrabold text-white">
          {t("episodes")}
        </h2>

        {animeSeasons.length > 1 && (
          <div className="apk-no-scrollbar -mx-3 mt-2 flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5">
            {animeSeasons.map((seasonOpt) => (
              <Link
                key={seasonOpt.id}
                href={getMobileWatchHref("anime", seasonOpt.id, { autoplay: true })}
                className={`inline-flex min-h-[32px] shrink-0 items-center rounded-full border px-3 text-[11.5px] font-bold ${
                  seasonOpt.isCurrent
                    ? "border-white bg-[#2E6BFF] text-white"
                    : "border-[#27386E] bg-[#0D1638] text-[#A6B6DF]"
                }`}
              >
                {t("season")} {seasonOpt.seasonNumber}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-2 grid max-h-[300px] grid-cols-5 gap-1.5 overflow-y-auto pr-0.5">
          {animeEpisodeNumbers.map((num) => {
            const epObj = animeEpisodes.find((e) => e.number === num);
            const active = selectedAnimeEp === num && isWatching;
            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  beginStreamLoad();
                  setSelectedAnimeEp(num);
                  setIsWatching(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                title={epObj?.title || `Episode ${num}`}
                className={`flex min-h-[38px] flex-col items-center justify-center rounded-[10px] border text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? "border-[#14B87A] bg-[#14B87A] text-[#041810]"
                    : epObj?.filler
                      ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
                      : "border-[#223266] bg-[#0A1230] text-[#D7E3FF] active:bg-[#18275D]"
                }`}
              >
                <span>{num}</span>
              </button>
            );
          })}
        </div>
      </section>
    ) : null;

  return (
    <MobileShell hideHeader activeBottomTab="home">
      {shareCopied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#4B82FF]/50 bg-[#0D1A4A] px-4 py-2 text-xs font-bold text-white shadow-xl whitespace-nowrap"
        >
          Link copied
        </div>
      )}

      {error && !catalogItem ? (
        <div className="pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t("back")}
            className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[15px] cursor-pointer"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <div className="apk-card mt-6 rounded-[20px] p-8 text-center">
            <p className="text-sm font-bold text-red-200">{error}</p>
            <Link
              href="/mobile"
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#2E6BFF] px-5 text-sm font-bold text-white"
            >
              {t("home")}
            </Link>
          </div>
        </div>
      ) : loading && !catalogItem ? (
        <div className="space-y-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <div className="h-11 w-11 rounded-[15px] bg-[#111B42] animate-pulse" />
            <div className="flex gap-2">
              <div className="h-11 w-11 rounded-[15px] bg-[#111B42] animate-pulse" />
              <div className="h-11 w-11 rounded-[15px] bg-[#111B42] animate-pulse" />
            </div>
          </div>
          <div className="mx-auto h-[236px] w-[158px] rounded-[20px] bg-[#111B42] animate-pulse" />
          <div className="mx-auto h-7 w-2/3 rounded-lg bg-[#162456] animate-pulse" />
          <div className="h-[52px] w-full rounded-[18px] bg-[#162456] animate-pulse" />
        </div>
      ) : (
        <div ref={playerTopRef} className="space-y-3">
          {/* Full-bleed Backdrop Hero Header */}
          <div className="relative -mx-4 -mt-3 overflow-hidden px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3">
            {/* Movie/Series/Anime Background Image */}
            {backdropUrl ? (
              <div
                className={`pointer-events-none absolute z-0 overflow-hidden ${
                  isWatching ? "inset-x-0 top-0 h-[340px] opacity-45" : "inset-0"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={backdropUrl}
                  alt=""
                  aria-hidden="true"
                  onError={() => setBackdropFailed(true)}
                  className="h-full w-full object-cover object-top blur-[5px] scale-[1.04]"
                  style={{
                    maskImage:
                      "linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 68%, rgba(0,0,0,0.55) 86%, rgba(0,0,0,0) 100%)",
                    WebkitMaskImage:
                      "linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 68%, rgba(0,0,0,0.55) 86%, rgba(0,0,0,0) 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(5,9,30,0.12) 0%, rgba(5,9,30,0.08) 38%, rgba(5,9,30,0.22) 66%, rgba(5,9,30,0.58) 82%, rgba(5,9,30,0.92) 94%, #05091e 100%)",
                  }}
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[360px]"
                style={{
                  background:
                    "radial-gradient(ellipse 90% 60% at 50% 10%, rgba(46,107,255,0.3) 0%, rgba(5,9,30,0) 75%)",
                }}
              />
            )}

            {/* Floating Top Action Bar: Back | Share + Bookmark */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBack}
                aria-label={t("back")}
                className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[15px] transition-transform active:scale-95 cursor-pointer"
              >
                <BackIcon className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share"
                  className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[15px] transition-transform active:scale-95 cursor-pointer"
                >
                  <ShareIcon className="h-[19px] w-[19px]" />
                </button>

                {catalogItem && (
                  <button
                    type="button"
                    onClick={() => toggleSaved(catalogItem)}
                    aria-label={saved ? t("savedLabel") : t("save")}
                    aria-pressed={saved}
                    className={`flex h-11 w-11 items-center justify-center rounded-[15px] border transition-all active:scale-95 cursor-pointer ${
                      saved
                        ? "border-[#4B82FF] bg-[#2E6BFF] text-white shadow-[0_6px_18px_rgba(46,107,255,0.45)]"
                        : "apk-glass-icon-btn"
                    }`}
                  >
                    <BookmarkIcon filled={saved} className="h-[19px] w-[19px]" />
                  </button>
                )}
              </div>
            </div>

            {/* Active Video Player Section (when watching) */}
            {isWatching && (
              <section aria-label="Video player" className="relative z-10 mt-3 space-y-2.5">
                <div className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-[#243468] bg-black shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                  {streamLoading ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#060B20] px-4 text-center">
                      <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#4B82FF] border-t-transparent" />
                      <p className="text-xs font-bold text-[#C7D7FF]">
                        {t("connecting", { server: servers[serverIdx] || "Server" })}
                      </p>
                    </div>
                  ) : streamError || !embedUrl ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#060B20] px-5 text-center">
                      <p className="text-xs font-semibold text-red-200">
                        {streamError || t("streamUnavailable")}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            beginStreamLoad();
                            setReloadNonce((n) => n + 1);
                          }}
                          className="min-h-[38px] rounded-xl bg-[#2E6BFF] px-4 text-xs font-bold text-white cursor-pointer"
                        >
                          {t("retry")}
                        </button>
                        {serverIdx + 1 < servers.length && (
                          <button
                            type="button"
                            onClick={() => {
                              beginStreamLoad();
                              setServerIdx((i) => i + 1);
                            }}
                            className="min-h-[38px] rounded-xl bg-[#14B87A] px-4 text-xs font-extrabold text-[#041810] cursor-pointer"
                          >
                            {servers[serverIdx + 1]} →
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <iframe
                      key={`${embedUrl}-${reloadNonce}`}
                      src={embedUrl}
                      title={catalogItem?.title || "Stream Player"}
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      referrerPolicy="no-referrer"
                      className="h-full w-full border-0"
                    />
                  )}
                </div>

                {/* Episode quick navigation bar (Series & Anime) */}
                {(kind === "series" || kind === "anime") && (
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
                          className="apk-icon-btn min-h-[36px] rounded-[11px] px-2.5 text-xs font-bold cursor-pointer"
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
                          className="min-h-[36px] rounded-[11px] bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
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
                          className="apk-icon-btn min-h-[36px] rounded-[11px] px-2.5 text-xs font-bold cursor-pointer"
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
                          className="min-h-[36px] rounded-[11px] bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
                        >
                          {t("nextEpisode")}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Servers Card */}
                <div className="rounded-[18px] border border-[#24356B] bg-[#0B122C]/92 p-3 shadow-[0_12px_32px_rgba(2,6,22,0.55)]">
                  {/* Header: Icon + Servers + Reload button */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#14204A] text-[#8AAFFF]">
                        <ServerIcon className="h-4 w-4" />
                      </span>
                      <span className="font-[family-name:var(--font-poppins)] text-[15px] font-extrabold tracking-[-0.01em] text-white">
                        Servers
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        beginStreamLoad();
                        setReloadNonce((n) => n + 1);
                      }}
                      aria-label={t("reloadPlayer")}
                      className="flex h-8 items-center gap-1.5 rounded-[10px] border border-white/[0.15] bg-[#121C40] px-2.5 text-[11.5px] font-bold text-[#E6EEFF] active:bg-[#1B2A5C] transition-colors cursor-pointer"
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      <span>{t("reloadPlayer")}</span>
                    </button>
                  </div>

                  {/* Active Status + Hint */}
                  <div className="mt-2 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold">
                      {streamLoading ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-[#F5B724] border-t-transparent"
                          />
                          <span className="truncate text-[#F5B724]">
                            {t("connecting", { server: servers[serverIdx] || "Server" })}
                          </span>
                        </>
                      ) : streamError ? (
                        <>
                          <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0 text-[#F5B724]" />
                          <span className="truncate text-[#F5B724]">
                            {servers[serverIdx]} unavailable
                          </span>
                        </>
                      ) : (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full bg-[#19CC88]"
                          />
                          <span className="truncate text-[#19CC88]">
                            {servers[serverIdx]}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-[#8A9AC4]">
                      {t("streamSwitchHint")}
                    </p>
                  </div>

                  {/* Main Servers 2-Column Grid */}
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {servers.slice(0, mainServerCount).map((name, idx) => {
                      const active = serverIdx === idx;
                      const isWarnState = active && (Boolean(streamError) || streamLoading);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            beginStreamLoad();
                            setServerIdx(idx);
                          }}
                          aria-pressed={active}
                          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[11px] border px-2.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                            isWarnState
                              ? "border-[#B68838] bg-[#241E22] text-[#F7CA63]"
                              : active
                                ? "border-[#4B82FF] bg-[#172B66] text-white shadow-[0_0_14px_rgba(53,104,255,0.28)]"
                                : "border-white/[0.12] bg-[#151E3E] text-[#E6EEFF] active:bg-[#1E2B57]"
                          }`}
                        >
                          {active && streamError && (
                            <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0 text-[#F5B724]" />
                          )}
                          <span className="truncate">{name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Alternative Servers Toggle */}
                  {servers.length > mainServerCount && (
                    <div className="mt-2.5 border-t border-white/[0.08] pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowAltServers((v) => !v)}
                        aria-expanded={showAltServers}
                        className="flex w-full items-center justify-between text-[12.5px] font-bold text-[#DCE6FF] cursor-pointer"
                      >
                        <span>{t("altServers")}</span>
                        <ChevronRightIcon
                          className={`h-4 w-4 text-[#8E9FC9] transition-transform ${
                            showAltServers ? "rotate-90" : ""
                          }`}
                        />
                      </button>

                      {showAltServers && (
                        <>
                          <p className="mt-1 text-[11px] text-[#7E8FB8]">
                            {t("altServersHint")}
                          </p>
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {servers.slice(mainServerCount).map((name, offset) => {
                              const idx = mainServerCount + offset;
                              const active = serverIdx === idx;
                              const isWarnState =
                                active && (Boolean(streamError) || streamLoading);
                              return (
                                <button
                                  key={name}
                                  type="button"
                                  onClick={() => {
                                    beginStreamLoad();
                                    setServerIdx(idx);
                                  }}
                                  aria-pressed={active}
                                  className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                                    isWarnState
                                      ? "border-[#B68838] bg-[#241E22] text-[#F7CA63]"
                                      : active
                                        ? "border-[#4B82FF] bg-[#172B66] text-white"
                                        : "border-white/[0.1] bg-[#121A36] text-[#C8D5F5] active:bg-[#1B274F]"
                                  }`}
                                >
                                  {active && streamError && (
                                    <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0 text-[#F5B724]" />
                                  )}
                                  <span className="truncate">{name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Subtitle Language Strip (for supported servers) */}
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
                            className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-extrabold cursor-pointer ${
                              subLang === opt.code
                                ? "border-[#2E6BFF] bg-[#2E6BFF] text-white"
                                : "border-[#243468] bg-[#09112D] text-[#A6B6DF]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Episodes right after Servers when watching Series/Anime */}
            {isWatching && episodesSection && (
              <div className="relative z-10 mt-2.5">{episodesSection}</div>
            )}

            {/* Media Info: Horizontal compact layout when watching, centered hero preview before watching */}
            {catalogItem &&
              (isWatching ? (
                <section className="relative z-10 mt-4">
                  <div className="flex items-start gap-3.5">
                    {/* Compact Poster Thumbnail */}
                    <div
                      className="relative w-[96px] aspect-[2/3] shrink-0 overflow-hidden rounded-[14px] border border-white/[0.1] shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
                      style={{
                        background: getPosterFallbackGradient(
                          catalogItem.title,
                          catalogItem.id
                        ),
                      }}
                    >
                      {heroPosterUrl && !posterFailed ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={heroPosterUrl}
                          alt={catalogItem.title}
                          onError={() => setPosterFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-end p-2">
                          <span className="text-[10px] font-extrabold uppercase leading-tight text-white">
                            {catalogItem.title}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Right Info Column */}
                    <div className="min-w-0 flex-1 pt-0.5">
                      <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-white">
                        {catalogItem.title}
                      </h1>

                      {/* Rating Ring + Year/Runtime & Kind/Quality */}
                      <div className="mt-2.5 flex items-center gap-3">
                        <RatingRing rating={catalogItem.rating} size={42} />
                        <div className="min-w-0">
                          {metaPrimaryLine && (
                            <p className="text-[13px] font-bold leading-snug text-white">
                              {metaPrimaryLine}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center gap-2 text-[12px] font-semibold text-[#8E9FC9]">
                            <span>{kindLabel}</span>
                            <span className="rounded-[6px] border border-white/25 bg-white/[0.04] px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-white">
                              {catalogItem.quality || "HD"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Genre Pills */}
                      {catalogItem.genres.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {catalogItem.genres.slice(0, 3).map((genre) => (
                            <span
                              key={genre}
                              className="rounded-full border border-white/[0.14] bg-[#121B3D] px-2.5 py-1 text-[11px] font-semibold leading-none text-[#DCE6FF]"
                            >
                              {genre}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Wide Save + Optional Download Button */}
                  <div className="mt-4 flex w-full items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSaved(catalogItem)}
                      aria-pressed={saved}
                      aria-label={saved ? t("savedLabel") : t("save")}
                      className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[15px] border px-4 text-[14px] font-bold transition-all active:scale-[0.99] cursor-pointer ${
                        saved
                          ? "border-[#4B82FF] bg-[#182B6B] text-white"
                          : "border-white/[0.15] bg-[#141D3D] text-white active:bg-[#1C2852]"
                      }`}
                    >
                      <BookmarkIcon filled={saved} className="h-[18px] w-[18px]" />
                      <span>{saved ? t("savedLabel") : t("save")}</span>
                    </button>

                    {downloadableTorrents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowDownloads((v) => !v)}
                        aria-expanded={showDownloads}
                        aria-label={t("downloadTorrent")}
                        className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[15px] border border-white/[0.15] bg-[#141D3D] text-[#E6EEFF] active:bg-[#1C2852] transition-all active:scale-95 cursor-pointer"
                      >
                        <DownloadIcon className="h-[19px] w-[19px]" />
                      </button>
                    )}
                  </div>

                  {torrentDownloadDrawer}

                  {/* Overview Heading + Body */}
                  {overview && (
                    <div className="mt-5 w-full text-left">
                      <h2 className="font-[family-name:var(--font-poppins)] text-[16px] font-extrabold tracking-[-0.01em] text-white">
                        {t("overview")}
                      </h2>
                      <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#B8C6E8]">
                        {displayedOverview}
                      </p>
                      {showReadMore && (
                        <button
                          type="button"
                          onClick={() => setOverviewExpanded((v) => !v)}
                          className="mt-1.5 text-xs font-bold text-[#6B9BFF] active:opacity-75 cursor-pointer"
                        >
                          {overviewExpanded ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>
                  )}
                </section>
              ) : (
                <section className="relative z-10 flex flex-col items-center pt-3">
                  <div
                    className="relative z-0 w-[158px] sm:w-[172px] aspect-[2/3] overflow-hidden rounded-[20px] shadow-[0_24px_60px_-10px_rgba(0,0,0,0.82),0_10px_28px_-8px_rgba(0,0,0,0.6)]"
                    style={{
                      background: getPosterFallbackGradient(
                        catalogItem.title,
                        catalogItem.id
                      ),
                    }}
                  >
                    {heroPosterUrl && !posterFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroPosterUrl}
                        alt={catalogItem.title}
                        onError={() => setPosterFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-end p-3">
                        <span className="text-xs font-extrabold uppercase leading-tight text-white">
                          {catalogItem.title}
                        </span>
                      </div>
                    )}

                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#3568FF] px-3 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_12px_rgba(53,104,255,0.5)]">
                      {catalogItem.rating >= 7.5 ? "Featured" : kindLabel}
                    </span>
                  </div>

                  {/* Title */}
                  <h1 className="relative z-10 mt-4 max-w-[360px] text-center font-[family-name:var(--font-poppins)] text-[25px] font-extrabold leading-[1.18] tracking-[-0.02em] text-white">
                    {catalogItem.title}
                  </h1>

                  {/* Metadata Row: Rating Ring | Year | Kind | HD */}
                  <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-3 text-[13.5px] font-semibold text-[#D9E4FF]">
                    <RatingRing rating={catalogItem.rating} size={46} />
                    {catalogItem.year > 0 && (
                      <>
                        <span>{catalogItem.year}</span>
                        <span className="h-4 w-px bg-white/15" aria-hidden="true" />
                      </>
                    )}
                    <span>{kindLabel}</span>
                    <span className="h-4 w-px bg-white/15" aria-hidden="true" />
                    <span className="rounded-[7px] border border-white/25 bg-white/[0.04] px-2 py-0.5 text-[11.5px] font-bold text-white">
                      {catalogItem.quality || "HD"}
                    </span>
                  </div>

                  {/* Genres Line */}
                  {catalogItem.genres.length > 0 && (
                    <p className="relative z-10 mt-2.5 text-center text-[13px] font-medium text-[#8E9FC9]">
                      {catalogItem.genres.slice(0, 3).join(", ")}
                    </p>
                  )}

                  {/* Primary Action Row: Compact Blue Watch Now + Bookmark (+ optional Download) */}
                  <div className="relative z-10 mt-5 flex w-full items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartWatching}
                      className="apk-watch-cta flex min-h-[50px] flex-1 max-w-[225px] items-center justify-center gap-2.5 rounded-[18px] px-5 text-[15px] font-extrabold transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <PlayIcon className="h-4 w-4" />
                      <span>{t("watchNow")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSaved(catalogItem)}
                      aria-pressed={saved}
                      aria-label={saved ? t("savedLabel") : t("save")}
                      className={`flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[17px] border text-[14px] font-bold transition-all active:scale-95 cursor-pointer ${
                        saved
                          ? "border-[#4B82FF] bg-[#182B6B] text-white"
                          : "border-white/[0.14] bg-[#0D1533]/90 text-[#E6EEFF] active:bg-[#162354]"
                      }`}
                    >
                      <BookmarkIcon filled={saved} className="h-5 w-5" />
                    </button>

                    {downloadableTorrents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowDownloads((v) => !v)}
                        aria-expanded={showDownloads}
                        aria-label={t("downloadTorrent")}
                        className="flex h-[50px] w-[42px] shrink-0 items-center justify-center rounded-[15px] border border-white/[0.14] bg-[#0D1533]/90 text-[#E6EEFF] active:bg-[#162354] transition-all active:scale-95 cursor-pointer"
                      >
                        <DownloadIcon className="h-[18px] w-[18px]" />
                      </button>
                    )}
                  </div>

                  {torrentDownloadDrawer}

                  {/* Overview Text (clean directly on dark surface) */}
                  {overview && (
                    <div className="mx-auto mt-6 w-full max-w-[380px] text-center">
                      <p className="text-justify text-[13.5px] leading-[1.6] text-[#B8C6E8]">
                        {displayedOverview}
                      </p>
                      {showReadMore && (
                        <button
                          type="button"
                          onClick={() => setOverviewExpanded((v) => !v)}
                          className="mt-1.5 text-xs font-bold text-[#6B9BFF] active:opacity-75 cursor-pointer"
                        >
                          {overviewExpanded ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>
                  )}
                </section>
              ))}
          </div>

          {/* More like this (Movies, Series, Anime — bigger cards) */}
          {suggestions.length > 0 && (
            <section className="relative z-10 pb-2">
              <div className="mb-3.5 flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-poppins)] text-[19px] font-extrabold tracking-[-0.02em] text-white">
                  More like this
                </h2>
                <Link
                  href={seeAllHref}
                  className="apk-see-all-pill inline-flex min-h-[34px] items-center gap-1 rounded-full px-3.5 text-[12.5px] font-bold active:opacity-75 transition-opacity"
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
