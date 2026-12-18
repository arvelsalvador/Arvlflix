"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Hls from "hls.js";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import ScrollableFilterRow from "@/components/ScrollableFilterRow";
import WatchHelpButton from "@/components/WatchHelpButton";
import EmbedServerHint from "@/components/EmbedServerHint";
import { useLowEndMode } from "@/lib/lowEndMode";
import {
  fetchSportplusMatchesClient,
  fetchSportplusSidebarClient,
  type SportplusEmbedStream,
  type SportplusFixture,
  type SportplusHighlightItem,
  type SportplusSidebarSport,
  type SportplusTeam,
} from "@/lib/sportplus";

const SPORTS_QUALITY_PREF_KEY = "arvlflix_sports_quality_pref";
const POLL_INTERVAL_MS = 60_000;

const SPORT_PRIORITY: Record<string, number> = {
  basketball: 1,
  football: 2,
  "american football": 3,
  hockey: 4,
  fight: 5,
  baseball: 6,
  tennis: 7,
  "motor sports": 8,
  cricket: 9,
  rugby: 10,
  golf: 11,
  darts: 12,
  snooker: 13,
  "iptv live": 98,
  "24/7 streams": 99,
};

const LEAGUE_PRIORITY: Record<string, number> = {
  nba: 1,
  nfl: 2,
  nhl: 3,
  ufc: 4,
  boxing: 5,
  epl: 6,
  "premier league": 6,
  "champions league": 7,
  ucl: 7,
  laliga: 8,
  "serie a": 9,
  bundesliga: 10,
  "ligue 1": 11,
  mls: 12,
  ncaab: 13,
  ncaaf: 14,
};

function sortSportsList(list: SportplusSidebarSport[]): SportplusSidebarSport[] {
  return [...list].sort((a, b) => {
    const ka = a.name.trim().toLowerCase();
    const kb = b.name.trim().toLowerCase();
    const pa = SPORT_PRIORITY[ka] ?? 50;
    const pb = SPORT_PRIORITY[kb] ?? 50;
    if (pa !== pb) return pa - pb;
    const totalA = (a.cs?.live ?? 0) + (a.cs?.not_started ?? 0);
    const totalB = (b.cs?.live ?? 0) + (b.cs?.not_started ?? 0);
    if (totalB !== totalA) return totalB - totalA;
    return a.name.localeCompare(b.name);
  });
}

function sortTournamentsList(
  tournaments: SportplusSidebarSport["tournaments"]
): SportplusSidebarSport["tournaments"] {
  return [...tournaments].sort((a, b) => {
    const pa = LEAGUE_PRIORITY[a.name.trim().toLowerCase()] ?? 50;
    const pb = LEAGUE_PRIORITY[b.name.trim().toLowerCase()] ?? 50;
    if (pa !== pb) return pa - pb;
    const liveDiff = (b.cs?.live ?? 0) - (a.cs?.live ?? 0);
    if (liveDiff !== 0) return liveDiff;
    const upDiff = (b.cs?.not_started ?? 0) - (a.cs?.not_started ?? 0);
    if (upDiff !== 0) return upDiff;
    return a.name.localeCompare(b.name);
  });
}

const TEAM_GRADIENTS = [
  "from-[#2563EB]/45 via-[#1E3A8A]/65 to-[#0F172A]/90",
  "from-[#7C3AED]/45 via-[#4C1D95]/65 to-[#0F172A]/90",
  "from-[#059669]/45 via-[#065F46]/65 to-[#0F172A]/90",
  "from-[#DC2626]/45 via-[#7F1D1D]/65 to-[#0F172A]/90",
  "from-[#D97706]/45 via-[#78350F]/65 to-[#0F172A]/90",
  "from-[#0891B2]/45 via-[#155E75]/65 to-[#0F172A]/90",
  "from-[#4F46E5]/45 via-[#312E81]/65 to-[#0F172A]/90",
  "from-[#DB2777]/45 via-[#831843]/65 to-[#0F172A]/90",
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function getTeamGradient(name: string): string {
  return TEAM_GRADIENTS[hashString(name) % TEAM_GRADIENTS.length];
}

function getTeamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function textColorForHex(hex: string | null | undefined): string {
  if (!hex) return "#ffffff";
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.55 ? "#111827" : "#ffffff";
}

function isHlsStream(stream?: SportplusEmbedStream | null): boolean {
  if (!stream) return false;
  return (
    Boolean(stream.is_hls) ||
    stream.provider === "iptv" ||
    /\.m3u8(\?|$)/i.test(stream.url)
  );
}

function HlsVideoPlayer({
  src,
  title,
  reloadNonce,
}: {
  src: string;
  title: string;
  reloadNonce: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;
    let cancelled = false;
    setErrorMsg(null);
    setLoading(true);

    const onCanPlay = () => {
      if (!cancelled) setLoading(false);
    };

    video.addEventListener("canplay", onCanPlay);

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      video.play().catch(() => {});
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!cancelled) {
          setLoading(false);
          video.play().catch(() => {});
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal && !cancelled) {
          setLoading(false);
          setErrorMsg(
            "This public IPTV stream is currently offline or geo-restricted. Try another mirror or channel."
          );
          hls?.destroy();
        }
      });
    } else {
      setLoading(false);
      setErrorMsg("Your browser does not support HLS (.m3u8) playback.");
    }

    return () => {
      cancelled = true;
      video.removeEventListener("canplay", onCanPlay);
      if (hls) hls.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [src, reloadNonce]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
      <video
        ref={videoRef}
        controls
        playsInline
        autoPlay
        aria-label={title}
        className="h-full w-full bg-black object-contain"
      />
      {loading && !errorMsg && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50">
          <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur-sm">
            Loading Ad-Free HLS stream...
          </span>
        </div>
      )}
      {errorMsg && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center">
          <p className="text-sm font-semibold text-white">Stream Unavailable</p>
          <p className="mt-1.5 max-w-md text-xs text-slate-400">{errorMsg}</p>
        </div>
      )}
    </div>
  );
}

function isSdStream(stream: SportplusEmbedStream): boolean {
  if (stream.quality?.toUpperCase() === "SD") return true;
  const combined = `${stream.label ?? ""} ${stream.url ?? ""}`;
  return /\bSD\b|540p|480p|360p|low[-_\s]?res/i.test(combined);
}

function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
  };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = (conn.effectiveType || "").toLowerCase();
  if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
  if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 3) {
    return true;
  }
  return false;
}

const SPORT_BANNER_IMAGES: Record<string, string> = {
  basketball:
    "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=640&q=75",
  football:
    "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=640&q=75",
  nfl:
    "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=640&q=75",
  hockey:
    "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?auto=format&fit=crop&w=640&q=75",
  fight:
    "https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=640&q=75",
  cricket:
    "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=640&q=75",
  motorsport:
    "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=640&q=75",
  rugby:
    "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=640&q=75",
  tennis:
    "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=640&q=75",
  golf:
    "https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=640&q=75",
  baseball:
    "https://images.unsplash.com/photo-1508344928928-7165b67de128?auto=format&fit=crop&w=640&q=75",
  darts:
    "https://images.unsplash.com/photo-1545041552-becc2efcccc4?auto=format&fit=crop&w=640&q=75",
  snooker:
    "https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=640&q=75",
  stadium:
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=640&q=75",
};

function getSportBannerImage(
  sportLabel?: string | null,
  tourneyLabel?: string | null,
  title?: string | null
): string {
  const combined = `${tourneyLabel ?? ""} ${sportLabel ?? ""} ${title ?? ""}`.toLowerCase();
  if (/nfl|american football|gridiron|redzone|super bowl/.test(combined)) {
    return SPORT_BANNER_IMAGES.nfl;
  }
  if (/nba|basketball|ncaab|euroleague|wnba|hoops|nbl/.test(combined)) {
    return SPORT_BANNER_IMAGES.basketball;
  }
  if (/nhl|hockey|ice hockey/.test(combined)) return SPORT_BANNER_IMAGES.hockey;
  if (/ufc|mma|boxing|fight|wwe|aew|wrestling|combat|kickboxing|bkfc/.test(combined)) {
    return SPORT_BANNER_IMAGES.fight;
  }
  if (/cricket|ipl|ashes|willow/.test(combined)) return SPORT_BANNER_IMAGES.cricket;
  if (/darts|pdc/.test(combined)) return SPORT_BANNER_IMAGES.darts;
  if (/snooker|billiard|pool/.test(combined)) return SPORT_BANNER_IMAGES.snooker;
  if (/formula|f1|motor|racing|nascar|rally|motogp|indy/.test(combined)) {
    return SPORT_BANNER_IMAGES.motorsport;
  }
  if (/rugby|afl|footy|australian football/.test(combined)) return SPORT_BANNER_IMAGES.rugby;
  if (/tennis|atp|wta|wimbledon/.test(combined)) return SPORT_BANNER_IMAGES.tennis;
  if (/golf|pga|masters/.test(combined)) return SPORT_BANNER_IMAGES.golf;
  if (/mlb|baseball/.test(combined)) return SPORT_BANNER_IMAGES.baseball;
  if (/football|soccer|premier|epl|laliga|champions|serie a|bundesliga|fifa|golazo|uefa|liga|cup/.test(combined)) {
    return SPORT_BANNER_IMAGES.football;
  }
  return SPORT_BANNER_IMAGES.stadium;
}

function formatBannerStart(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "UPCOMING";
  const now = new Date();
  const timePart = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .toUpperCase();
  if (d.toDateString() === now.toDateString()) {
    return `TODAY · ${timePart}`;
  }
  const datePart = d
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
  return `${datePart} · ${timePart}`;
}

function getFixtureDisplayTitle(fixture: SportplusFixture): string {
  const home = fixture.home?.name?.trim() ?? "";
  const away = fixture.away?.name?.trim() ?? "";
  if (!away || away.toLowerCase() === "live feed") {
    return fixture.name?.trim() || home || "Live Match";
  }
  if (home && away) return `${home} vs ${away}`;
  return fixture.name?.trim() || home || away || "Live Match";
}

function getLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "tbd";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateGroupLabel(dateKey: string): string {
  if (dateKey === "tbd") return "Date TBD";
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();
  const todayKey = getLocalDateKey(now.toISOString());
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = getLocalDateKey(tomorrow.toISOString());

  const formatted = date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  if (dateKey === todayKey) return `Today · ${formatted}`;
  if (dateKey === tomorrowKey) return `Tomorrow · ${formatted}`;
  return formatted;
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "Starting any moment";
  const totalMinutes = Math.floor(msRemaining / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
  return `Starts in ${Math.max(1, minutes)}m`;
}

function splitTeamDisplay(fullName: string): { city: string; nickname: string } {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return { city: "", nickname: trimmed };
  if (parts.length === 2) return { city: parts[0], nickname: parts[1] };
  return {
    city: parts.slice(0, -1).join(" "),
    nickname: parts[parts.length - 1],
  };
}

function TeamEmblem({
  team,
  streamColor,
}: {
  team: SportplusTeam;
  streamColor?: string | null;
}) {
  const crestUrl = team.espnId ? `/api/img/${team.espnId}` : team.logoUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = failedUrl !== null && failedUrl === crestUrl;
  const { city, nickname } = splitTeamDisplay(team.name);
  const tileColor = team.color ?? streamColor ?? null;
  const gradient = getTeamGradient(team.name);

  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      {crestUrl && !imgFailed ? (
        <div className="relative flex size-12 sm:size-16 items-center justify-center rounded-full border border-white/10 bg-[#071127]/70 p-2 shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={crestUrl}
            alt=""
            width={48}
            height={48}
            loading="lazy"
            onError={() => setFailedUrl(crestUrl)}
            className="size-full object-contain"
          />
        </div>
      ) : (
        <div
          className={
            tileColor
              ? "relative flex size-12 sm:size-16 items-center justify-center rounded-full border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_8px_20px_rgba(0,0,0,0.45)]"
              : `relative flex size-12 sm:size-16 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br ${gradient} shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_8px_20px_rgba(0,0,0,0.45)]`
          }
          style={
            tileColor
              ? { backgroundColor: `#${tileColor}`, color: textColorForHex(tileColor) }
              : undefined
          }
        >
          <span className="text-xs sm:text-sm font-extrabold tracking-wide">
            {team.code ? team.code.slice(0, 4).toUpperCase() : getTeamInitials(team.name)}
          </span>
        </div>
      )}
      <div className="mt-2 sm:mt-2.5 min-h-[30px] sm:min-h-[34px] max-w-full px-0.5">
        {city && (
          <p className="truncate text-[10px] sm:text-[11px] leading-tight text-slate-400">
            {city}
          </p>
        )}
        <p className="truncate text-xs sm:text-[13px] font-bold leading-snug text-white transition-colors group-hover:text-[#7AA4FF]">
          {nickname}
        </p>
      </div>
    </div>
  );
}

function FixtureCard({
  fixture,
  onSelect,
}: {
  fixture: SportplusFixture;
  onSelect: (fixture: SportplusFixture) => void;
}) {
  const isLive = fixture.is_live;
  const sportLabel = fixture.sport_name || "Sports";
  const tourneyLabel = fixture.tournament_name || "";
  const displayTitle = getFixtureDisplayTitle(fixture);
  const formattedStart = formatBannerStart(fixture.start);
  const hasScores =
    fixture.home_score !== null &&
    fixture.home_score !== undefined &&
    fixture.away_score !== null &&
    fixture.away_score !== undefined;

  const fallbackImg = getSportBannerImage(sportLabel, tourneyLabel, displayTitle);
  const primaryImg =
    fixture.poster && /^https?:\/\//i.test(fixture.poster)
      ? fixture.poster
      : fallbackImg;

  const [imgSrc, setImgSrc] = useState<string>(primaryImg);
  const [imgHidden, setImgHidden] = useState(false);

  useEffect(() => {
    setImgSrc(primaryImg);
    setImgHidden(false);
  }, [primaryImg]);

  return (
    <button
      type="button"
      onClick={() => onSelect(fixture)}
      className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1633] text-left transition duration-200 hover:-translate-y-0.5 hover:border-white/40 hover:bg-[#101f44] hover:shadow-[0_12px_30px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    >
      {/* Top Visual Banner */}
      <div className="relative flex h-[126px] sm:h-[132px] w-full shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#102046] to-[#09132b] p-2.5 sm:p-3">
        {!imgHidden && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imgSrc}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => {
              if (imgSrc !== fallbackImg) {
                setImgSrc(fallbackImg);
              } else {
                setImgHidden(true);
              }
            }}
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#060c1c]/45 via-[#060c1c]/25 to-[#070e22]/90" />

        {/* Top-left LIVE / Time badge */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e11d48] px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase shadow-[0_2px_10px_rgba(225,29,72,0.45)]">
              <span className="size-1.5 animate-pulse rounded-full bg-white" />
              LIVE
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md border border-white/15 bg-[#0b1630]/85 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-200 uppercase">
              {formattedStart}
            </span>
          )}
        </div>

        {/* Bottom-left Sport tag */}
        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center rounded-md border border-white/15 bg-[#070e20]/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-100 uppercase">
            {sportLabel}
          </span>
        </div>
      </div>

      {/* Bottom Info Body */}
      <div className="flex flex-1 flex-col justify-start gap-1 px-3.5 py-3">
        <div className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.005em] text-slate-50 transition-colors group-hover:text-white">
          {displayTitle}
          {hasScores && (
            <span className="ml-1.5 inline-block rounded-md border border-white/15 bg-white/[0.08] px-1.5 py-0.5 align-middle text-[12px] font-bold text-slate-200 tabular-nums">
              {fixture.home_score} - {fixture.away_score}
            </span>
          )}
        </div>
        <div className="truncate text-[13px] font-normal text-[#8ba3cf]">
          {tourneyLabel || sportLabel}
        </div>
      </div>
    </button>
  );
}

function HighlightCard({
  item,
  onSelect,
}: {
  item: SportplusHighlightItem;
  onSelect: (item: SportplusHighlightItem) => void;
}) {
  const sportLabel = item.sport_name || "Sports";
  const bannerImg = getSportBannerImage(
    sportLabel,
    item.tournament_name,
    item.title
  );
  const [imgHidden, setImgHidden] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1633] text-left transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/50 hover:bg-[#101f44] hover:shadow-[0_12px_30px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
    >
      {/* Top Visual Banner */}
      <div className="relative flex h-[126px] sm:h-[132px] w-full shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#102046] to-[#09132b] p-2.5 sm:p-3">
        {!imgHidden && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bannerImg}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImgHidden(true)}
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#060c1c]/45 via-[#060c1c]/25 to-[#070e22]/90" />

        {/* Top row: FINAL + score */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md border border-white/15 bg-[#0b1630]/85 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-200 uppercase">
            FINAL · HIGHLIGHTS
          </span>
          {item.home_score !== null && item.away_score !== null && (
            <span className="rounded-md border border-white/15 bg-[#070e20]/85 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
              <span
                className={
                  item.home_winner === true
                    ? "text-emerald-400"
                    : item.away_winner === true
                      ? "text-slate-400"
                      : "text-white"
                }
              >
                {item.home_score}
              </span>
              <span className="mx-1 text-slate-500">–</span>
              <span
                className={
                  item.away_winner === true
                    ? "text-emerald-400"
                    : item.home_winner === true
                      ? "text-slate-400"
                      : "text-white"
                }
              >
                {item.away_score}
              </span>
            </span>
          )}
        </div>

        {/* Bottom-left Sport tag */}
        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center rounded-md border border-white/15 bg-[#070e20]/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-100 uppercase">
            {sportLabel}
          </span>
        </div>
      </div>

      {/* Bottom Info Body */}
      <div className="flex flex-1 flex-col justify-start gap-1 px-3.5 py-3">
        <div className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.005em] text-slate-50 transition-colors group-hover:text-white">
          {item.home.name} vs {item.away.name}
        </div>
        <div className="truncate text-[13px] font-normal text-[#8ba3cf]">
          {item.tournament_name || sportLabel}
        </div>
      </div>
    </button>
  );
}

interface SportplusHubProps {
  initialSidebar: SportplusSidebarSport[];
  initialMatches: SportplusFixture[];
  initialHighlights?: SportplusHighlightItem[];
}

export default function SportplusHub({
  initialSidebar,
  initialMatches,
  initialHighlights = [],
}: SportplusHubProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { lowEndMode } = useLowEndMode();

  const [sidebar, setSidebar] = useState<SportplusSidebarSport[]>(initialSidebar);
  const [matches, setMatches] = useState<SportplusFixture[]>(initialMatches);
  const [highlights, setHighlights] = useState<SportplusHighlightItem[]>(initialHighlights);

  const [activeSport, setActiveSport] = useState<string>("all");
  const [activeTournament, setActiveTournament] = useState<string>("all");
  const [activeSection, setActiveSection] = useState<"all" | "live" | "upcoming" | "finished">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Active modal state
  const [selectedFixture, setSelectedFixture] = useState<SportplusFixture | null>(null);
  const [selectedHighlight, setSelectedHighlight] = useState<SportplusHighlightItem | null>(null);
  const [activeMirrorIndex, setActiveMirrorIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [playerEngine, setPlayerEngine] = useState<"jw" | "clappr">("jw");
  const [sdPref, setSdPref] = useState<"auto" | "sd" | "hd">(() => {
    if (typeof window === "undefined") return "auto";
    try {
      const raw = window.localStorage.getItem(SPORTS_QUALITY_PREF_KEY);
      return raw === "sd" || raw === "hd" ? raw : "auto";
    } catch {
      return "auto";
    }
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const preferSd =
    sdPref === "sd" || (sdPref === "auto" && (lowEndMode || isSlowConnection()));

  // Poll live fixtures periodically
  const refreshData = useCallback(async () => {
    try {
      const [nextSidebar, nextMatches] = await Promise.all([
        fetchSportplusSidebarClient("en"),
        fetchSportplusMatchesClient({ lang: "en" }),
      ]);
      if (nextSidebar.length > 0) setSidebar(nextSidebar);
      if (nextMatches.items.length > 0) {
        setMatches(nextMatches.items);
        if (nextMatches.highlights) setHighlights(nextMatches.highlights);
      }
    } catch {
      // Ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
        void refreshData();
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refreshData]);

  // Close modal on Escape
  useEffect(() => {
    if (!selectedFixture && !selectedHighlight) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedFixture(null);
        setSelectedHighlight(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedFixture, selectedHighlight]);

  const trimmedSearch = searchQuery.trim().toLowerCase();

  const sortedSidebar = useMemo(() => sortSportsList(sidebar), [sidebar]);

  // Available tournaments for the selected sport (major leagues first)
  const activeSportEntry = useMemo(
    () =>
      activeSport === "all"
        ? null
        : sortedSidebar.find((s) => s.name.toLowerCase() === activeSport) ?? null,
    [sortedSidebar, activeSport]
  );

  const sortedActiveTournaments = useMemo(
    () =>
      activeSportEntry ? sortTournamentsList(activeSportEntry.tournaments) : [],
    [activeSportEntry]
  );

  const filteredFixtures = useMemo(() => {
    return matches.filter((f) => {
      const sportKey = (f.sport_name || "").toLowerCase();
      if (activeSport === "all") {
        // Keep the All feed focused on live/upcoming matches unless user searches or selects IPTV Live
        if (!trimmedSearch && sportKey === "iptv live") return false;
      } else if (sportKey !== activeSport) {
        return false;
      }
      if (activeTournament !== "all") {
        if ((f.tournament_name || "").toLowerCase() !== activeTournament) return false;
      }
      if (trimmedSearch) {
        const hay = `${f.name} ${f.home.name} ${f.away.name} ${f.sport_name || ""} ${f.tournament_name || ""}`.toLowerCase();
        if (!hay.includes(trimmedSearch)) return false;
      }
      return true;
    });
  }, [matches, activeSport, activeTournament, trimmedSearch]);

  const filteredHighlights = useMemo(() => {
    return highlights.filter((h) => {
      if (activeSport !== "all") {
        if (h.sport_name.toLowerCase() !== activeSport) return false;
      }
      if (activeTournament !== "all") {
        if (h.tournament_name.toLowerCase() !== activeTournament) return false;
      }
      if (trimmedSearch) {
        const hay = `${h.title} ${h.home.name} ${h.away.name} ${h.sport_name} ${h.tournament_name}`.toLowerCase();
        if (!hay.includes(trimmedSearch)) return false;
      }
      return true;
    });
  }, [highlights, activeSport, activeTournament, trimmedSearch]);

  const liveFixtures = useMemo(
    () => filteredFixtures.filter((f) => f.is_live),
    [filteredFixtures]
  );

  const upcomingFixtures = useMemo(
    () =>
      filteredFixtures
        .filter((f) => !f.is_live)
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [filteredFixtures]
  );

  // Group upcoming fixtures by local date
  const upcomingByDate = useMemo(() => {
    const groups = new Map<string, SportplusFixture[]>();
    for (const f of upcomingFixtures) {
      const key = getLocalDateKey(f.start);
      const list = groups.get(key) ?? [];
      list.push(f);
      groups.set(key, list);
    }
    return [...groups.entries()].map(([dateKey, items]) => ({
      dateKey,
      label: formatDateGroupLabel(dateKey),
      items,
    }));
  }, [upcomingFixtures]);

  const liveCount = liveFixtures.length;
  const upcomingCount = upcomingFixtures.length;
  const endedCount = filteredHighlights.length;
  const totalMatched = liveCount + upcomingCount + endedCount;

  const handleSelectSport = (sportKey: string) => {
    setActiveSport(sportKey);
    setActiveTournament("all");
  };

  const handleOpenFixture = (fixture: SportplusFixture) => {
    setSelectedHighlight(null);
    setSelectedFixture(fixture);
    setActiveMirrorIndex(0);
    setReloadNonce(0);
  };

  const handleOpenHighlight = (item: SportplusHighlightItem) => {
    setSelectedFixture(null);
    setSelectedHighlight(item);
  };

  const sortedSelectedMirrors = useMemo(() => {
    const raw = selectedFixture?.embed_streams ?? [];
    if (!preferSd) return raw;
    const sd: SportplusEmbedStream[] = [];
    const hd: SportplusEmbedStream[] = [];
    for (const m of raw) {
      if (isSdStream(m)) sd.push(m);
      else hd.push(m);
    }
    return [...sd, ...hd];
  }, [selectedFixture, preferSd]);

  const hasSdMirror = useMemo(
    () => (selectedFixture?.embed_streams ?? []).some(isSdStream),
    [selectedFixture]
  );

  const toggleSdFirst = () => {
    const next = preferSd ? "hd" : "sd";
    setSdPref(next);
    setActiveMirrorIndex(0);
    try {
      window.localStorage.setItem(SPORTS_QUALITY_PREF_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const currentMirror = sortedSelectedMirrors[activeMirrorIndex];
  const currentIsHls = isHlsStream(currentMirror);
  const iframeSrc = currentMirror
    ? currentIsHls
      ? currentMirror.url
      : playerEngine === "clappr"
        ? `${currentMirror.url.split("#")[0]}#player=clappr`
        : currentMirror.url
    : null;

  const showLive = activeSection === "all" || activeSection === "live";
  const showUpcoming = activeSection === "all" || activeSection === "upcoming";
  const showHighlights = activeSection === "all" || activeSection === "finished";

  return (
    <div
      ref={rootRef}
      className="mx-auto max-w-[1440px] px-3.5 sm:px-6 pt-2 pb-10 sm:pb-14"
    >
      <TvRemoteNavigation rootRef={rootRef} />

      {/* Page Header + Search bar (matching Movies / Series / Anime) */}
      <div className="mb-4 sm:mb-6 flex flex-col justify-between gap-3 sm:gap-4 md:flex-row md:items-center">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-poppins)] text-[28px] font-black leading-none tracking-tight text-white sm:text-5xl md:text-6xl">
              Live <span className="text-[#4F8BFF]">Sports</span>
            </h1>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-sm text-slate-400">
              {trimmedSearch
                ? `Results matching "${searchQuery.trim()}"`
                : "Global live sports, upcoming schedules & highlights. Free DamiTV mirrors, no sign-up."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-0.5 md:hidden">
            <WatchHelpButton
              variant="sports-hub"
              className="rounded-full border-white/15 bg-[#0b1630]/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-md"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-1 items-center gap-2 md:w-[420px]"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teams, leagues, or sports..."
              aria-label="Search live sports"
              className="h-10 sm:h-[46px] w-full min-w-0 rounded-[10px] border border-white/[0.08] bg-white/[0.06] px-3 sm:px-4 text-sm sm:text-base text-white placeholder:text-slate-500 focus:border-[#2F6BFF]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 sm:h-[46px] shrink-0 cursor-pointer rounded-[10px] bg-[#2F6BFF] px-3.5 sm:px-5 text-sm sm:text-base font-semibold text-white transition hover:bg-[#2558DB]"
            >
              Search
            </button>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="h-10 sm:h-[46px] shrink-0 cursor-pointer rounded-[10px] border border-white/10 bg-white/[0.06] px-2.5 sm:px-3 text-xs sm:text-sm text-slate-300 transition hover:bg-white/[0.12]"
              >
                Clear
              </button>
            )}
          </form>
          <div className="hidden shrink-0 items-center gap-2.5 md:flex">
            <WatchHelpButton
              variant="sports-hub"
              className="h-[46px] rounded-[10px] border-white/12 bg-[#0b1630]/65 px-3.5 text-xs font-semibold backdrop-blur-md"
            />
          </div>
        </div>
      </div>

      {/* Single-line Organized Sport Filter Pills (major sports first, 24/7 last) */}
      <ScrollableFilterRow
        ariaLabel="Filter by sport"
        innerClassName="flex flex-nowrap items-center gap-2 py-2 px-1"
      >
        <button
          type="button"
          onClick={() => handleSelectSport("all")}
          className={`shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-xs sm:text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F8BFF]/70 ${
            activeSport === "all"
              ? "border-[#6BA0FF]/70 bg-[#2F6BFF] text-white shadow-[0_2px_10px_rgba(47,107,255,0.35)]"
              : "border-white/10 bg-[#0b1630]/65 text-slate-300 backdrop-blur-sm hover:border-white/25 hover:bg-[#112246]/75 hover:text-white"
          }`}
        >
          All
        </button>
        {sortedSidebar.map((sport) => {
          const key = sport.name.toLowerCase();
          const isSelected = activeSport === key;
          const liveBadge = sport.cs?.live ?? 0;
          return (
            <button
              key={sport.id}
              type="button"
              onClick={() => handleSelectSport(key)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F8BFF]/70 ${
                isSelected
                  ? "border-[#6BA0FF]/70 bg-[#2F6BFF] text-white shadow-[0_2px_10px_rgba(47,107,255,0.35)]"
                  : "border-white/10 bg-[#0b1630]/65 text-slate-300 backdrop-blur-sm hover:border-white/25 hover:bg-[#112246]/75 hover:text-white"
              }`}
            >
              <span>{sport.name}</span>
              {liveBadge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {liveBadge}
                </span>
              )}
            </button>
          );
        })}
      </ScrollableFilterRow>

      {/* Sticky Unified Control Bar: Status Tabs (left) + League Dropdown (right) */}
      {(totalMatched > 0 || sortedActiveTournaments.length > 1) && (
        <div className="sticky top-[62px] sm:top-[70px] z-20 mt-2 rounded-2xl border border-white/[0.08] bg-[#071128]/80 px-2.5 py-2 sm:px-3.5 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.35)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <ScrollableFilterRow
              role="tablist"
              ariaLabel="Filter sports by game status"
              className="min-w-0 flex-1"
              innerClassName="flex flex-nowrap items-center gap-1.5 py-1 px-0.5"
            >
              {(
                [
                  {
                    id: "all",
                    label: "All",
                    count: totalMatched,
                    dotClass: "bg-white/70",
                    pulse: false,
                  },
                  {
                    id: "live",
                    label: "Live Now",
                    count: liveCount,
                    dotClass: "bg-red-500",
                    pulse: liveCount > 0,
                  },
                  {
                    id: "upcoming",
                    label: "Next Live",
                    count: upcomingCount,
                    dotClass: "bg-[#4F8BFF]",
                    pulse: false,
                  },
                  {
                    id: "finished",
                    label: "Highlights",
                    count: endedCount,
                    dotClass: "bg-emerald-400",
                    pulse: false,
                  },
                ] as const
              ).map((tab) => {
                const isSelected = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSection(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F8BFF]/70 ${
                      isSelected
                        ? "border-[#6BA0FF]/60 bg-[#2F6BFF] text-white shadow-[0_2px_10px_rgba(47,107,255,0.3)]"
                        : "border-transparent bg-white/[0.04] text-slate-300 hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${tab.dotClass} ${
                        tab.pulse ? "animate-pulse" : ""
                      }`}
                    />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-white/[0.07] text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </ScrollableFilterRow>

            {activeSportEntry && sortedActiveTournaments.length > 1 && (
              <div className="flex shrink-0 items-center gap-2">
                <label
                  htmlFor="sports-league-select"
                  className="hidden sm:inline text-xs font-medium text-slate-400"
                >
                  League:
                </label>
                <select
                  id="sports-league-select"
                  value={activeTournament}
                  onChange={(e) => setActiveTournament(e.target.value)}
                  className="h-9 max-w-[210px] cursor-pointer rounded-xl border border-white/12 bg-[#0c1a38]/95 px-3 text-xs sm:text-sm font-medium text-white outline-none transition hover:border-white/25 focus:border-[#4F8BFF]"
                >
                  <option value="all">All {activeSportEntry.name}</option>
                  {sortedActiveTournaments.map((t) => (
                    <option key={t.id} value={t.name.toLowerCase()}>
                      {t.name} ({(t.cs?.live ?? 0) + (t.cs?.not_started ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty State */}
      {totalMatched === 0 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-[#0b1630]/50 p-10 text-center">
          <p className="text-base font-semibold text-white">No matches found</p>
          <p className="mt-1 text-sm text-slate-400">
            Try clearing your search or selecting another sport.
          </p>
          {(trimmedSearch || activeSport !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveSport("all");
                setActiveTournament("all");
              }}
              className="mt-4 cursor-pointer rounded-full bg-[#2F6BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B7BFF]"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Sections */}
      <div className="mt-6 space-y-10">
        {/* 1. LIVE NOW */}
        {showLive && liveFixtures.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="size-2.5 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.85)]" />
                <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  Live Now
                </h2>
                <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-300 tabular-nums">
                  {liveFixtures.length}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {liveFixtures.map((fixture) => (
                <FixtureCard
                  key={fixture.id}
                  fixture={fixture}
                  onSelect={handleOpenFixture}
                />
              ))}
            </div>
          </section>
        )}

        {/* 2. NEXT LIVE (Date-grouped Upcoming Schedule) */}
        {showUpcoming && upcomingByDate.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-[#4F8BFF]" />
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Upcoming Schedule
              </h2>
              <span className="rounded-full border border-[#4F8BFF]/30 bg-[#4F8BFF]/15 px-2.5 py-0.5 text-xs font-bold text-[#8AB4FF] tabular-nums">
                {upcomingFixtures.length}
              </span>
            </div>

            {upcomingByDate.map((group) => (
              <div key={group.dateKey} className="space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold tracking-wider text-slate-300 uppercase sm:text-sm">
                    {group.label}
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    ({group.items.length})
                  </span>
                  <div className="h-px flex-1 bg-white/[0.07]" />
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((fixture) => (
                    <FixtureCard
                      key={fixture.id}
                      fixture={fixture}
                      onSelect={handleOpenFixture}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 3. HIGHLIGHTS (Finished Matches) */}
        {showHighlights && filteredHighlights.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-emerald-400" />
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Recent Highlights
              </h2>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300 tabular-nums">
                {filteredHighlights.length}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredHighlights.map((item) => (
                <HighlightCard
                  key={item.id}
                  item={item}
                  onSelect={handleOpenHighlight}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Inline Player Modal (Live / Upcoming Fixture) */}
      {selectedFixture &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md"
            onClick={() => setSelectedFixture(null)}
          >
            <div
              className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/15 bg-[#071024] p-4 sm:p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-zinc-300 uppercase">
                      {selectedFixture.tournament_name || selectedFixture.sport_name}
                    </span>
                    {selectedFixture.is_live ? (
                      <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <span className="size-1.5 animate-pulse rounded-full bg-white" />
                        LIVE NOW
                      </span>
                    ) : (
                      <span className="rounded bg-[#2F6BFF]/25 px-2 py-0.5 text-[10px] font-semibold text-blue-300 uppercase">
                        Upcoming
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-white sm:text-2xl">
                    {selectedFixture.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFixture(null)}
                  aria-label="Close player"
                  className="shrink-0 cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/15 hover:text-white"
                >
                  ✕ Close
                </button>
              </div>

              {/* Player Body */}
              <div className="mt-4 space-y-4">
                {!selectedFixture.is_live ? (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-[#0b1630] via-[#070f23] to-[#0b1630] p-6 text-center">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#4F8BFF]/40 bg-[#4F8BFF]/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-blue-300 uppercase">
                      <span className="size-1.5 rounded-full bg-[#4F8BFF]" />
                      Upcoming
                    </span>
                    <h3 className="mt-4 text-xl font-bold text-white sm:text-2xl">
                      {formatCountdown(Date.parse(selectedFixture.start) - nowMs)}
                    </h3>
                    <p className="mt-1.5 max-w-md text-sm text-zinc-400">
                      Scheduled for{" "}
                      {new Date(selectedFixture.start).toLocaleString([], {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      . Streams become playable once the match goes live.
                    </p>
                  </div>
                ) : iframeSrc ? (
                  <>
                    {currentIsHls ? (
                      <HlsVideoPlayer
                        src={iframeSrc}
                        title={`${selectedFixture.name} — ${currentMirror?.label || "IPTV HLS"}`}
                        reloadNonce={reloadNonce}
                      />
                    ) : (
                      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                        <iframe
                          key={`${iframeSrc}::${reloadNonce}`}
                          src={iframeSrc}
                          title={`${selectedFixture.name} — ${currentMirror?.label || "DamiTV"}`}
                          className="h-full w-full border-0"
                          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="origin"
                        />
                        <EmbedServerHint
                          servers={sortedSelectedMirrors.map(
                            (m, idx) => m.label || `DamiTV — Server ${idx + 1}`
                          )}
                          selectedServer={activeMirrorIndex}
                          onSelectServer={setActiveMirrorIndex}
                          onReload={() => setReloadNonce((n) => n + 1)}
                        />
                      </div>
                    )}

                    {/* Mirror Switcher + Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-zinc-400">
                          Mirrors:
                        </span>
                        {sortedSelectedMirrors.map((mirror, idx) => {
                          const isActive = idx === activeMirrorIndex;
                          const isSd = isSdStream(mirror);
                          const isHls = isHlsStream(mirror);
                          const lang = mirror.language?.toUpperCase() || "EN";
                          return (
                            <button
                              key={`${mirror.url}-${idx}`}
                              type="button"
                              onClick={() => setActiveMirrorIndex(idx)}
                              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                                isActive
                                  ? "border-orange-500 bg-zinc-900 text-white shadow-[0_0_0_1px_rgba(249,115,22,0.35)]"
                                  : "border-white/10 bg-zinc-900/70 text-zinc-200 hover:border-white/25 hover:bg-zinc-900"
                              }`}
                            >
                              <span>{mirror.label}</span>
                              {isHls && (
                                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                                  HLS
                                </span>
                              )}
                              {isSd && (
                                <span className="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                                  SD
                                </span>
                              )}
                              <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                                {lang}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {hasSdMirror && (
                          <button
                            type="button"
                            onClick={toggleSdFirst}
                            className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                              preferSd
                                ? "border-emerald-500/70 bg-emerald-600/20 text-emerald-300"
                                : "border-white/15 text-zinc-400 hover:border-white/30 hover:text-white"
                            }`}
                          >
                            {preferSd ? "SD First: ON" : "SD First: OFF"}
                          </button>
                        )}
                        {!currentIsHls && (
                          <>
                            <span className="text-xs text-zinc-500">Player:</span>
                            {(["jw", "clappr"] as const).map((engine) => (
                              <button
                                key={engine}
                                type="button"
                                onClick={() => setPlayerEngine(engine)}
                                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase transition ${
                                  playerEngine === engine
                                    ? "border-[#4F8BFF] bg-[#4F8BFF]/20 text-blue-300"
                                    : "border-white/15 text-zinc-400 hover:border-white/30 hover:text-white"
                                }`}
                              >
                                {engine}
                              </button>
                            ))}
                          </>
                        )}
                        {currentIsHls && (
                          <button
                            type="button"
                            onClick={() => setReloadNonce((n) => n + 1)}
                            className="cursor-pointer rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
                          >
                            Reload stream
                          </button>
                        )}
                        <a
                          href={iframeSrc}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
                        >
                          Open in new tab &#8599;
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0b1630]/60 p-6 text-center">
                    <p className="text-base font-semibold text-white">
                      Waiting for streams
                    </p>
                    <p className="mt-1 text-sm text-zinc-400">
                      DamiTV mirrors are being checked right now. Try again in a moment.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Highlights Modal (Finished Matches) */}
      {selectedHighlight &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md"
            onClick={() => setSelectedHighlight(null)}
          >
            <div
              className="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-[#071024] p-5 sm:p-7 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 uppercase">
                    {selectedHighlight.tournament_name} · Final
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-white sm:text-2xl">
                    {selectedHighlight.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedHighlight(null)}
                  aria-label="Close highlights"
                  className="shrink-0 cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/15 hover:text-white"
                >
                  ✕ Close
                </button>
              </div>

              <div className="mt-6 flex flex-col items-center rounded-xl border border-white/10 bg-gradient-to-br from-[#0b1428] via-[#070d1d] to-[#0b1428] p-6 text-center">
                <div className="grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center gap-4">
                  <TeamEmblem team={selectedHighlight.home} />
                  <div className="text-center">
                    {selectedHighlight.home_score !== null &&
                    selectedHighlight.away_score !== null ? (
                      <p className="text-2xl font-black text-white tabular-nums sm:text-3xl">
                        {selectedHighlight.home_score} – {selectedHighlight.away_score}
                      </p>
                    ) : (
                      <p className="text-sm font-bold text-slate-400">FINAL</p>
                    )}
                    {selectedHighlight.status_detail && (
                      <p className="mt-1 text-xs text-slate-400">
                        {selectedHighlight.status_detail}
                      </p>
                    )}
                  </div>
                  <TeamEmblem team={selectedHighlight.away} />
                </div>

                <p className="mt-4 max-w-md text-xs sm:text-sm text-zinc-400">
                  The live broadcast has ended. Catch the full highlights or game replay on YouTube.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <a
                    href={selectedHighlight.highlights_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#2F6BFF] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#3B7BFF]"
                  >
                    <span>Watch Highlights &#8599;</span>
                  </a>
                  <a
                    href={selectedHighlight.replay_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.12]"
                  >
                    <span>Full Game Replay &#8599;</span>
                  </a>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
