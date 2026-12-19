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
  splitHeroTitle,
  type MobileCatalogItem,
  type MobileMediaKind,
} from "../model/mobileTypes";
import HorizontalCarousel from "./HorizontalCarousel";
import {
  BackIcon,
  BookmarkIcon,
  ChevronRightIcon,
  DownloadIcon,
  PlayIcon,
  RefreshIcon,
  ServerIcon,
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
          setSuggestions((data.suggestions ?? []).map(movieToMobileItem));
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

  const castList = useMemo(() => {
    if (kind === "movie" && movieDetail?.cast) {
      return movieDetail.cast.slice(0, 10).map((c) => ({
        name: c.name,
        role: c.character_name || "",
        image: c.url_small_image || "",
      }));
    }
    if (kind === "series" && seriesDetail?.cast) {
      return seriesDetail.cast.slice(0, 10).map((c) => ({
        name: c.name,
        role: c.character || "",
        image: c.image || "",
      }));
    }
    return [];
  }, [kind, movieDetail, seriesDetail]);

  const kindLabel =
    kind === "series"
      ? t("seriesKind")
      : kind === "anime"
        ? t("animeKind")
        : t("movie");

  const subtitleMeta =
    kind === "movie" && movieDetail?.runtime
      ? `${movieDetail.runtime} min`
      : kind === "series" && seriesSeasons.length > 0
        ? `${seriesSeasons.length} ${t("season")}${seriesSeasons.length > 1 ? "s" : ""}`
        : kind === "anime" && animeDetail?.episodes_count
          ? `${animeDetail.episodes_count} eps`
          : kindLabel;

  const heroTitleParts = catalogItem
    ? splitHeroTitle(catalogItem.title)
    : { lead: "", accent: "" };

  return (
    <MobileShell hideHeader hideBottomNav>
      {/* Sticky Compact Watch Header */}
      <div className="sticky top-0 z-30 -mx-4 mb-3 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#070E2E]/95 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              router.back();
            } else {
              router.push("/mobile");
            }
          }}
          aria-label={t("back")}
          className="apk-icon-btn flex h-11 items-center gap-1 rounded-[12px] px-3 text-sm font-bold cursor-pointer"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t("back")}</span>
        </button>

        <p className="min-w-0 flex-1 truncate text-center text-sm font-extrabold text-white">
          {catalogItem?.title || t("loading")}
        </p>

        {catalogItem ? (
          <button
            type="button"
            onClick={() => toggleSaved(catalogItem)}
            aria-label={saved ? t("savedLabel") : t("save")}
            aria-pressed={saved}
            className={`flex h-11 w-11 items-center justify-center rounded-[12px] border transition-colors cursor-pointer ${
              saved
                ? "border-[#2E6BFF] bg-[#182B6B] text-white"
                : "apk-icon-btn"
            }`}
          >
            <BookmarkIcon filled={saved} className="h-[18px] w-[18px]" />
          </button>
        ) : (
          <div className="h-11 w-11" />
        )}
      </div>

      {error && !catalogItem ? (
        <div className="apk-card mt-6 rounded-[20px] p-8 text-center">
          <p className="text-sm font-bold text-red-200">{error}</p>
          <Link
            href="/mobile"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#2E6BFF] px-5 text-sm font-bold text-white"
          >
            {t("home")}
          </Link>
        </div>
      ) : loading && !catalogItem ? (
        <div className="space-y-4">
          <div className="apk-hero-card h-72 rounded-[22px] animate-pulse" />
          <div className="apk-card h-36 rounded-[18px] animate-pulse" />
        </div>
      ) : (
        <div ref={playerTopRef} className="space-y-4">
          {/* Active Video Player Section */}
          {isWatching && (
            <section aria-label="Video player" className="space-y-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-[18px] border border-[#22346E] bg-black shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                {streamLoading ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#060B20] px-4 text-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2E6BFF] border-t-transparent" />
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

              {/* Player Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-[#19CC88]">
                    {kind === "series" && selectedSeriesEp
                      ? `S${selectedSeriesEp.season} · E${selectedSeriesEp.number}${selectedSeriesEp.name ? ` — ${selectedSeriesEp.name}` : ""}`
                      : kind === "anime"
                        ? `EP ${selectedAnimeEp}`
                        : servers[serverIdx]}
                  </p>
                  <p className="text-[11px] text-[#8E9FC9]">
                    {t("streamSwitchHint")}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {kind === "series" && prevSeriesEp && (
                    <button
                      type="button"
                      onClick={() => {
                        beginStreamLoad();
                        setSelectedSeason(prevSeriesEp.season);
                        setSelectedSeriesEp(prevSeriesEp);
                      }}
                      className="apk-icon-btn min-h-[38px] rounded-[11px] px-2.5 text-xs font-bold cursor-pointer"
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
                      className="min-h-[38px] rounded-[11px] bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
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
                      className="apk-icon-btn min-h-[38px] rounded-[11px] px-2.5 text-xs font-bold cursor-pointer"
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
                      className="min-h-[38px] rounded-[11px] bg-[#14B87A] px-3 text-xs font-extrabold text-[#041810] cursor-pointer"
                    >
                      {t("nextEpisode")}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      beginStreamLoad();
                      setReloadNonce((n) => n + 1);
                    }}
                    aria-label={t("reloadPlayer")}
                    className="apk-icon-btn flex h-[38px] items-center gap-1.5 rounded-[11px] px-3 text-xs font-bold cursor-pointer"
                  >
                    <RefreshIcon className="h-3.5 w-3.5" />
                    <span>{t("reloadPlayer")}</span>
                  </button>
                </div>
              </div>

              {/* Server Switcher */}
              <div className="apk-card rounded-[18px] p-3.5">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#9EB0DC]">
                  <ServerIcon className="h-4 w-4 text-[#4B82FF]" />
                  <span>{t("mainServers")}</span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {servers.slice(0, mainServerCount).map((name, idx) => {
                    const active = serverIdx === idx;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          beginStreamLoad();
                          setServerIdx(idx);
                        }}
                        aria-pressed={active}
                        className={`min-h-[40px] rounded-[12px] border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[#14B87A] bg-[#14B87A] text-[#041810]"
                            : "border-[#283972] bg-[#0D1638] text-[#D7E3FF] active:bg-[#18265B]"
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>

                {/* Alternative Servers Toggle */}
                {servers.length > mainServerCount && (
                  <div className="mt-3 border-t border-[#1A2756] pt-2.5">
                    <button
                      type="button"
                      onClick={() => setShowAltServers((v) => !v)}
                      aria-expanded={showAltServers}
                      className="flex w-full items-center justify-between text-xs font-bold text-[#93A4CE] cursor-pointer"
                    >
                      <span>{t("altServers")}</span>
                      <ChevronRightIcon
                        className={`h-4 w-4 transition-transform ${
                          showAltServers ? "rotate-90" : ""
                        }`}
                      />
                    </button>

                    {showAltServers && (
                      <>
                        <p className="mt-1 text-[11px] text-[#7E8FB8]">
                          {t("altServersHint")}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {servers.slice(mainServerCount).map((name, offset) => {
                            const idx = mainServerCount + offset;
                            const active = serverIdx === idx;
                            return (
                              <button
                                key={name}
                                type="button"
                                onClick={() => {
                          beginStreamLoad();
                          setServerIdx(idx);
                        }}
                                aria-pressed={active}
                                className={`min-h-[38px] rounded-[11px] border px-3 text-xs font-bold transition-colors cursor-pointer ${
                                  active
                                    ? "border-[#2E6BFF] bg-[#2E6BFF] text-white"
                                    : "border-[#243468] bg-[#09112D] text-[#B8C7EC]"
                                }`}
                              >
                                {name}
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
                  <div className="mt-3 border-t border-[#1A2756] pt-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#93A4CE]">
                      {t("subtitleLang")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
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
                          className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-extrabold cursor-pointer ${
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

          {/* Hero Detail Card (matches Featured Hero Card design) */}
          {catalogItem && (
            <section className="apk-hero-card relative overflow-hidden rounded-[22px] p-4">
              {catalogItem.backdrop && catalogItem.backdrop !== catalogItem.poster && (
                <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={catalogItem.backdrop}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover object-center opacity-45"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(7,13,38,0.5) 0%, rgba(7,12,35,0.82) 55%, rgba(6,10,28,0.97) 100%)",
                    }}
                  />
                </div>
              )}

              <div className="relative z-10 flex items-start gap-3.5">
                <div
                  className="apk-hero-poster relative w-[96px] aspect-[2/3] shrink-0 overflow-hidden rounded-[13px]"
                  style={{
                    background: getPosterFallbackGradient(
                      catalogItem.title,
                      catalogItem.id
                    ),
                  }}
                >
                  {catalogItem.poster && !posterFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={catalogItem.poster}
                      alt={catalogItem.title}
                      onError={() => setPosterFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-end p-2">
                      <span className="text-[11px] font-extrabold uppercase leading-tight text-white">
                        {catalogItem.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-[8px] bg-[#2E6BFF] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                      {kindLabel}
                    </span>
                    {catalogItem.genres.slice(0, 2).map((g) => (
                      <span
                        key={g}
                        className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#121D46] px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]"
                      >
                        {g}
                      </span>
                    ))}
                    <span className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#121D46] px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]">
                      {catalogItem.quality || "HD"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <RatingRing rating={catalogItem.rating} size={46} />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-white">
                        {catalogItem.year > 0 ? `${catalogItem.year} · ` : ""}
                        {subtitleMeta}
                      </p>
                      <p className="truncate text-[12px] font-medium text-[#93A4CE]">
                        {catalogItem.rating > 0
                          ? t("ratedOf", {
                              rating: catalogItem.rating.toFixed(1),
                            })
                          : kindLabel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <h1 className="relative z-10 mt-3.5 font-[family-name:var(--font-poppins)] text-[24px] font-extrabold leading-[1.15] tracking-[-0.02em] text-white">
                <span>{heroTitleParts.lead}</span>
                {heroTitleParts.accent && (
                  <>
                    {" "}
                    <span className="text-[#19CC88]">
                      {heroTitleParts.accent}
                    </span>
                  </>
                )}
              </h1>

              {/* Primary CTA Row */}
              <div className="relative z-10 mt-4 flex items-center gap-2.5">
                {!isWatching && (
                  <button
                    type="button"
                    onClick={handleStartWatching}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#14B87A] px-4 text-[15px] font-extrabold text-[#041810] shadow-[0_6px_18px_rgba(20,184,122,0.3)] active:bg-[#10A16A] cursor-pointer"
                  >
                    <PlayIcon className="h-4 w-4" />
                    <span>{t("watchNow")}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleSaved(catalogItem)}
                  aria-pressed={saved}
                  className={`flex min-h-[48px] ${
                    isWatching ? "flex-1" : ""
                  } items-center justify-center gap-2 rounded-[14px] border px-4 text-[14px] font-bold cursor-pointer ${
                    saved
                      ? "border-[#2E6BFF] bg-[#172A66] text-white"
                      : "border-[#2C3E78] bg-[#0D1638] text-white active:bg-[#162354]"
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
                    className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-[14px] border border-[#2C3E78] bg-[#0D1638] px-3.5 text-[13.5px] font-bold text-[#D9E4FF] active:bg-[#162354] cursor-pointer"
                  >
                    <DownloadIcon className="h-4 w-4" />
                    <span>{t("downloadTorrent")}</span>
                  </button>
                )}
              </div>

              {/* Movie Torrent Download Drawer */}
              {showDownloads && downloadableTorrents.length > 0 && movieDetail && (
                <div className="relative z-10 mt-3 space-y-2 border-t border-[#1D2B5B] pt-3">
                  {downloadableTorrents.slice(0, 5).map((tor) => {
                    const torrentFileUrl = getTorrentDownloadUrl(tor);
                    const magnet = getMagnetLink(movieDetail, tor);
                    return (
                      <div
                        key={`${tor.hash}-${tor.quality}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#243468] bg-[#0A1230] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white">
                            {tor.quality || "HD"} {tor.type ? `· ${tor.type.toUpperCase()}` : ""}
                          </p>
                          <p className="text-[11px] text-[#8E9FC9]">
                            {tor.size || "Torrent"}{tor.seeds ? ` · ${tor.seeds} seeds` : ""}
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
              )}
            </section>
          )}

          {/* Series Seasons & Episodes Picker */}
          {kind === "series" && seriesSeasons.length > 0 && (
            <section className="apk-card rounded-[20px] p-4">
              <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
                {t("episodes")}
              </h2>

              {/* Season Strip */}
              <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
                {seriesSeasons.map((s) => {
                  const active = selectedSeason === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSeason(s)}
                      aria-pressed={active}
                      className={`min-h-[38px] shrink-0 rounded-full border px-4 text-xs font-bold cursor-pointer ${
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
              <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-0.5">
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
                      className={`flex w-full items-center gap-3 rounded-[14px] border p-2.5 text-left transition-colors cursor-pointer ${
                        isCurrent && isWatching
                          ? "border-[#14B87A] bg-[#0E2B2A]"
                          : "border-[#1D2B5B] bg-[#0A112E] active:bg-[#142052]"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                          isCurrent && isWatching
                            ? "bg-[#14B87A] text-[#041810]"
                            : "bg-[#121F4E] text-[#C6D6FF]"
                        }`}
                      >
                        E{ep.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-white">
                          {ep.name || `Episode ${ep.number}`}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#8D9EC8]">
                          {ep.airdate || ""}
                          {ep.runtime ? ` · ${ep.runtime}m` : ""}
                        </p>
                      </div>
                      <PlayIcon className="h-4 w-4 shrink-0 text-[#19CC88]" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Anime Seasons & Episodes Picker */}
          {kind === "anime" && (
            <section className="apk-card rounded-[20px] p-4">
              <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
                {t("episodes")}
              </h2>

              {animeSeasons.length > 1 && (
                <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
                  {animeSeasons.map((seasonOpt) => (
                    <Link
                      key={seasonOpt.id}
                      href={getMobileWatchHref("anime", seasonOpt.id)}
                      className={`inline-flex min-h-[38px] shrink-0 items-center rounded-full border px-4 text-xs font-bold ${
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

              <div className="mt-3 grid max-h-[320px] grid-cols-5 gap-2 overflow-y-auto pr-0.5">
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
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-[12px] border text-xs font-extrabold transition-colors cursor-pointer ${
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
          )}

          {/* Overview & Cast */}
          {(overview || castList.length > 0) && (
            <section className="apk-card rounded-[20px] p-4 space-y-4">
              {overview && (
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#9EB0DC]">
                    {t("overview")}
                  </h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#D0DCF8]">
                    {overview}
                  </p>
                </div>
              )}

              {castList.length > 0 && (
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#9EB0DC]">
                    {t("cast")}
                  </h2>
                  <div className="apk-no-scrollbar -mx-4 mt-2.5 flex gap-2.5 overflow-x-auto px-4 pb-1">
                    {castList.map((member) => (
                      <div
                        key={`${member.name}-${member.role}`}
                        className="w-[96px] shrink-0 rounded-xl border border-[#1E2C5E] bg-[#09112D] p-2 text-center"
                      >
                        <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#152459] text-xs font-extrabold text-[#B8CCFF]">
                          {member.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.image}
                              alt={member.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            member.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <p className="mt-1.5 truncate text-[11px] font-bold text-white">
                          {member.name}
                        </p>
                        {member.role && (
                          <p className="truncate text-[10px] text-[#8B9BC4]">
                            {member.role}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Similar Titles (Movies) */}
          {suggestions.length > 0 && (
            <section className="pt-1">
              <h2 className="mb-3 font-[family-name:var(--font-poppins)] text-[19px] font-extrabold tracking-[-0.02em] text-white">
                {t("relatedTitles")}
              </h2>
              <HorizontalCarousel ariaLabel={t("relatedTitles")}>
                {suggestions.map((item) => (
                  <PosterCard
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    variant="carousel"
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
