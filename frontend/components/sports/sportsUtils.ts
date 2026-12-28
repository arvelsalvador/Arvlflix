import type {
  SportplusEmbedStream,
  SportplusFixture,
  SportplusSidebarSport,
} from "@/lib/sportplus";

export const SPORTS_QUALITY_PREF_KEY = "arvlflix_sports_quality_pref";
export const SPORTS_VIEW_MODE_KEY = "arvlflix_sports_view_mode";
export const POLL_INTERVAL_MS = 60_000;

export const SPORT_PRIORITY: Record<string, number> = {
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

export const LEAGUE_PRIORITY: Record<string, number> = {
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

export function sortSportsList(
  list: SportplusSidebarSport[]
): SportplusSidebarSport[] {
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

export function sortTournamentsList(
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

const FALLBACK_HEX_PALETTE = [
  "2563eb",
  "e11d48",
  "059669",
  "d97706",
  "7c3aed",
  "0891b2",
  "4f46e5",
  "db2777",
];

export function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function normalizeHex(hex: string | null | undefined): string | null {
  if (!hex) return null;
  const clean = hex.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : null;
}

export function getTeamAccentHex(
  name: string,
  primary?: string | null,
  fallback?: string | null
): string {
  const valid = normalizeHex(primary) ?? normalizeHex(fallback);
  if (valid) return `#${valid}`;
  return `#${FALLBACK_HEX_PALETTE[hashString(name || "team") % FALLBACK_HEX_PALETTE.length]}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(47, 107, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function textColorForHex(hex: string | null | undefined): string {
  const clean = normalizeHex(hex);
  if (!clean) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.58 ? "#0b1120" : "#ffffff";
}

export function getTeamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  if (parts.length === 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts
    .filter((p) => p.length > 1 || /^[A-Z]$/i.test(p))
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export function splitTeamDisplay(fullName: string): {
  city: string;
  nickname: string;
} {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return { city: "", nickname: trimmed };
  if (parts.length === 2) return { city: parts[0], nickname: parts[1] };
  return {
    city: parts.slice(0, -1).join(" "),
    nickname: parts[parts.length - 1],
  };
}

export function isHeadToHeadFixture(fixture: SportplusFixture): boolean {
  const away = fixture.away?.name?.trim().toLowerCase() ?? "";
  const home = fixture.home?.name?.trim().toLowerCase() ?? "";
  return Boolean(home && away && away !== "live feed" && away !== home);
}

export function isHlsStream(stream?: SportplusEmbedStream | null): boolean {
  if (!stream) return false;
  return (
    Boolean(stream.is_hls) ||
    stream.provider === "iptv" ||
    /\.m3u8(\?|$)/i.test(stream.url)
  );
}

export function isSdStream(stream: SportplusEmbedStream): boolean {
  if (stream.quality?.toUpperCase() === "SD") return true;
  const combined = `${stream.label ?? ""} ${stream.url ?? ""}`;
  return /\bSD\b|540p|480p|360p|low[-_\s]?res/i.test(combined);
}

export function isDamiTvStream(stream?: SportplusEmbedStream | null): boolean {
  if (!stream) return false;
  if (stream.provider === "damitv") return true;
  return /^damitv\b/i.test((stream.label ?? "").trim());
}

/**
 * Always sorts DamiTV streams ahead of PPV and other providers so DamiTV is
 * the default server when available. When preferSd is true, SD streams are
 * preferred within each provider group without demoting DamiTV behind PPV.
 */
export function sortSportsStreams(
  streams?: readonly SportplusEmbedStream[] | null,
  preferSd = false
): SportplusEmbedStream[] {
  if (!streams || streams.length === 0) return [];
  const dami: SportplusEmbedStream[] = [];
  const others: SportplusEmbedStream[] = [];
  for (const stream of streams) {
    if (isDamiTvStream(stream)) dami.push(stream);
    else others.push(stream);
  }
  const orderGroup = (group: SportplusEmbedStream[]) => {
    if (!preferSd) return group;
    const sd: SportplusEmbedStream[] = [];
    const hd: SportplusEmbedStream[] = [];
    for (const s of group) {
      if (isSdStream(s)) sd.push(s);
      else hd.push(s);
    }
    return [...sd, ...hd];
  };
  return [...orderGroup(dami), ...orderGroup(others)];
}

export function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: {
      saveData?: boolean;
      effectiveType?: string;
      downlink?: number;
    };
  };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = (conn.effectiveType || "").toLowerCase();
  if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
  if (
    typeof conn.downlink === "number" &&
    conn.downlink > 0 &&
    conn.downlink < 3
  ) {
    return true;
  }
  return false;
}

export function getStreamSummary(fixture: SportplusFixture): {
  total: number;
  hasHls: boolean;
  hasHd: boolean;
} {
  const streams = fixture.embed_streams ?? [];
  const hasHls = streams.some((s) => isHlsStream(s));
  const hasHd = streams.some(
    (s) => s.quality?.toUpperCase() === "HD" || !isSdStream(s)
  );
  return { total: streams.length, hasHls, hasHd };
}

export function getFixtureDisplayTitle(fixture: SportplusFixture): string {
  const home = fixture.home?.name?.trim() ?? "";
  const away = fixture.away?.name?.trim() ?? "";
  if (!away || away.toLowerCase() === "live feed") {
    return fixture.name?.trim() || home || "Live Match";
  }
  if (home && away) return `${home} vs ${away}`;
  return fixture.name?.trim() || home || away || "Live Match";
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatBannerStart(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "UPCOMING";
  const now = new Date();
  const timePart = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .toUpperCase();
  if (d.toDateString() === now.toDateString()) {
    return `TODAY · ${timePart}`;
  }
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );
  if (d.toDateString() === tomorrow.toDateString()) {
    return `TOMORROW · ${timePart}`;
  }
  const datePart = d
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
  return `${datePart} · ${timePart}`;
}

export function getLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "tbd";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDateGroupLabel(dateKey: string): string {
  if (dateKey === "tbd") return "Date TBD";
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();
  const todayKey = getLocalDateKey(now.toISOString());
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );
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

export function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "Starting any moment";
  const totalMinutes = Math.floor(msRemaining / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
  return `Starts in ${Math.max(1, minutes)}m`;
}

export function formatCompactCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "Soon";
  const totalMinutes = Math.floor(msRemaining / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${minutes}m`;
  return `in ${Math.max(1, minutes)}m`;
}

const SPORT_BANNER_IMAGES: Record<string, string> = {
  basketball:
    "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1080&q=75",
  football:
    "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1080&q=75",
  nfl:
    "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=1080&q=75",
  hockey:
    "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?auto=format&fit=crop&w=1080&q=75",
  fight:
    "https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=1080&q=75",
  cricket:
    "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1080&q=75",
  motorsport:
    "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1080&q=75",
  rugby:
    "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1080&q=75",
  tennis:
    "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1080&q=75",
  golf:
    "https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1080&q=75",
  baseball:
    "https://images.unsplash.com/photo-1508344928928-7165b67de128?auto=format&fit=crop&w=1080&q=75",
  darts:
    "https://images.unsplash.com/photo-1545041552-becc2efcccc4?auto=format&fit=crop&w=1080&q=75",
  snooker:
    "https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=1080&q=75",
  stadium:
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1080&q=75",
};

export function getSportBannerImage(
  sportLabel?: string | null,
  tourneyLabel?: string | null,
  title?: string | null
): string {
  const combined =
    `${tourneyLabel ?? ""} ${sportLabel ?? ""} ${title ?? ""}`.toLowerCase();
  if (/nfl|american football|gridiron|redzone|super bowl/.test(combined)) {
    return SPORT_BANNER_IMAGES.nfl;
  }
  if (/nba|basketball|ncaab|euroleague|wnba|hoops|nbl/.test(combined)) {
    return SPORT_BANNER_IMAGES.basketball;
  }
  if (/nhl|hockey|ice hockey/.test(combined)) return SPORT_BANNER_IMAGES.hockey;
  if (
    /ufc|mma|boxing|fight|wwe|aew|wrestling|combat|kickboxing|bkfc/.test(
      combined
    )
  ) {
    return SPORT_BANNER_IMAGES.fight;
  }
  if (/cricket|ipl|ashes|willow/.test(combined))
    return SPORT_BANNER_IMAGES.cricket;
  if (/darts|pdc/.test(combined)) return SPORT_BANNER_IMAGES.darts;
  if (/snooker|billiard|pool/.test(combined))
    return SPORT_BANNER_IMAGES.snooker;
  if (/formula|f1|motor|racing|nascar|rally|motogp|indy/.test(combined)) {
    return SPORT_BANNER_IMAGES.motorsport;
  }
  if (/rugby|afl|footy|australian football/.test(combined)) {
    return SPORT_BANNER_IMAGES.rugby;
  }
  if (/tennis|atp|wta|wimbledon/.test(combined))
    return SPORT_BANNER_IMAGES.tennis;
  if (/golf|pga|masters/.test(combined)) return SPORT_BANNER_IMAGES.golf;
  if (/mlb|baseball/.test(combined)) return SPORT_BANNER_IMAGES.baseball;
  if (
    /football|soccer|premier|epl|laliga|champions|serie a|bundesliga|fifa|golazo|uefa|liga|cup/.test(
      combined
    )
  ) {
    return SPORT_BANNER_IMAGES.football;
  }
  return SPORT_BANNER_IMAGES.stadium;
}

/** Rank fixtures for the Hero Spotlight stage (live + major leagues + crests first). */
export function rankSpotlightFixtures(
  fixtures: SportplusFixture[],
  limit = 5
): SportplusFixture[] {
  const scored = fixtures
    .filter((f) => (f.sport_name || "").toLowerCase() !== "iptv live")
    .map((f) => {
      let score = 0;
      if (f.is_live) score += 1000;
      const lp =
        LEAGUE_PRIORITY[(f.tournament_name || "").trim().toLowerCase()] ?? 40;
      const sp =
        SPORT_PRIORITY[(f.sport_name || "").trim().toLowerCase()] ?? 40;
      score += Math.max(0, 60 - lp * 2) + Math.max(0, 40 - sp);
      if (isHeadToHeadFixture(f)) score += 80;
      if (f.home.espnId || f.home.logoUrl) score += 35;
      if (f.away.espnId || f.away.logoUrl) score += 35;
      score += Math.min(25, (f.embed_streams?.length ?? 0) * 5);
      return { fixture: f, score };
    });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return Date.parse(a.fixture.start) - Date.parse(b.fixture.start);
  });

  return scored.slice(0, limit).map((s) => s.fixture);
}
