import { probeStreamUrl } from "./sportsStreamHealth";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const DAMITV_API_URL = "https://ondemand.st/papi/api/streams";
export const IPTV_ORG_SPORTS_M3U_URL =
  "https://iptv-org.github.io/iptv/categories/sports.m3u";

const IPTV_CACHE_TTL_MS = 30 * 60_000;

export interface DamiTvSource {
  source?: string;
  id?: string;
  name?: string;
  embed?: string;
  sd?: number;
  hd?: number;
}

export interface DamiTvTeam {
  name?: string;
  badge?: string;
  color?: string;
}

export interface DamiTvStream {
  id?: string;
  name?: string;
  poster?: string;
  starts_at?: number | string;
  ends_at?: number | string;
  category_name?: string;
  status?: string;
  league?: string;
  always_live?: number | boolean;
  teams?: { home?: DamiTvTeam; away?: DamiTvTeam };
  sources?: DamiTvSource[];
  embed?: string;
}

export interface DamiTvCategory {
  category?: string;
  id?: number;
  streams?: DamiTvStream[];
}

export interface IptvSportsChannel {
  id: string;
  name: string;
  logo: string | null;
  url: string;
  quality: "HD" | "SD";
  group: string;
}

export interface ProviderEmbed {
  provider: "damitv" | "iptv";
  label: string;
  url: string;
  quality: "HD" | "SD";
  language: string;
  is_hls?: boolean;
}

let iptvCache: { expiresAt: number; channels: IptvSportsChannel[] } | null = null;

export function validHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:" ? trimmed : null;
  } catch {
    return null;
  }
}

export async function fetchDamiTvCategories(): Promise<{
  categories: DamiTvCategory[];
  ok: boolean;
}> {
  const res = await fetch(DAMITV_API_URL, {
    headers: { Accept: "application/json", "User-Agent": UA },
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  }).catch(() => null);

  if (!res?.ok) return { categories: [], ok: false };

  try {
    const payload = (await res.json()) as {
      success?: boolean;
      streams?: DamiTvCategory[];
    };
    if (payload?.success !== true || !Array.isArray(payload.streams)) {
      return { categories: [], ok: false };
    }
    return { categories: payload.streams, ok: true };
  } catch {
    return { categories: [], ok: false };
  }
}

export function extractDamiTvEmbeds(stream: DamiTvStream): ProviderEmbed[] {
  const embeds: ProviderEmbed[] = [];
  const seen = new Set<string>();

  for (const [idx, src] of (stream.sources ?? []).entries()) {
    const url = validHttpUrl(src.embed);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const quality: "HD" | "SD" = src.hd ? "HD" : src.sd ? "SD" : "HD";
    const name = src.name?.trim() || `Server ${idx + 1}`;
    embeds.push({
      provider: "damitv",
      label: `DamiTV — ${name}`,
      url,
      quality,
      language: "EN",
      is_hls: false,
    });
  }

  const mainUrl = validHttpUrl(stream.embed);
  if (mainUrl && !seen.has(mainUrl)) {
    seen.add(mainUrl);
    embeds.push({
      provider: "damitv",
      label: "DamiTV — Main Embed",
      url: mainUrl,
      quality: "HD",
      language: "EN",
      is_hls: false,
    });
  }

  return embeds;
}

const MAJOR_IPTV_RE =
  /\b(bein|espn|fox sports|cbs sports|nbc|sky sports|dazn|fifa|nba|nfl|nhl|mlb|ufc|wwe|boxing|mma|red bull|tennis|golf|motorsport|racing|f1|cricket|football|soccer|golazo|olympic|eurosport|sport\s?5|tsn|sportsnet|acc|pac-12|stadium|outdoor|fight)\b/i;

function classifyIptvGroup(name: string): string {
  const n = name.toLowerCase();
  if (/\b(football|soccer|fifa|golazo|laliga|bundesliga|premier|serie a|uefa)\b/.test(n)) {
    return "Football Channels";
  }
  if (/\b(nba|basketball|hoops|ncaa)\b/.test(n)) return "Basketball Channels";
  if (/\b(nfl|american football|gridiron)\b/.test(n)) return "NFL Channels";
  if (/\b(nhl|hockey)\b/.test(n)) return "Hockey Channels";
  if (/\b(ufc|mma|boxing|fight|wwe|wrestling|combat|kickboxing|glory|one)\b/.test(n)) {
    return "Combat Channels";
  }
  if (/\b(f1|formula|motor|racing|nascar|rally|drift|moto)\b/.test(n)) {
    return "Motorsport Channels";
  }
  if (/\b(tennis|golf|cricket|rugby|baseball|mlb)\b/.test(n)) {
    return "More Sports";
  }
  return "Sports Networks";
}

function parseM3uAttr(line: string, attr: string): string | null {
  const re = new RegExp(`${attr}="([^"]*)"`, "i");
  const match = line.match(re);
  return match?.[1]?.trim() || null;
}

export async function fetchIptvSportsChannels(
  limit = 60
): Promise<IptvSportsChannel[]> {
  const now = Date.now();
  if (iptvCache && now < iptvCache.expiresAt) {
    return iptvCache.channels.slice(0, limit);
  }

  const res = await fetch(IPTV_ORG_SPORTS_M3U_URL, {
    headers: { "User-Agent": UA, Accept: "text/plain,*/*" },
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  }).catch(() => null);

  if (!res?.ok) return [];
  const text = await res.text().catch(() => "");
  if (!text) return [];

  const lines = text.split(/\r?\n/);
  const parsed: Array<IptvSportsChannel & { priority: number }> = [];
  const seenUrls = new Set<string>();
  const seenNames = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("#EXTINF:")) continue;

    // Find next non-empty, non-comment URL line
    let urlLine = "";
    for (let j = i + 1; j < lines.length && j <= i + 4; j++) {
      const candidate = lines[j].trim();
      if (!candidate) continue;
      if (candidate.startsWith("#")) continue;
      urlLine = candidate;
      i = j;
      break;
    }

    if (!urlLine || !urlLine.startsWith("https://")) continue;
    if (!/\.m3u8(\?|$)/i.test(urlLine)) continue;
    if (seenUrls.has(urlLine)) continue;

    const commaIdx = line.lastIndexOf(",");
    const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : "";
    if (!rawName) continue;
    if (/\[geo-blocked\]|\[not 24\/7\]/i.test(rawName)) continue;

    const cleanName = rawName
      .replace(/\s*\((?:1080p|720p|576p|540p|480p|360p|4k|hd|sd)\)\s*/gi, " ")
      .replace(/\s*\[[^\]]+\]\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanName) continue;

    const nameKey = cleanName.toLowerCase();
    if (seenNames.has(nameKey)) continue;

    const tvgId = parseM3uAttr(line, "tvg-id") || cleanName;
    const logo = validHttpUrl(parseM3uAttr(line, "tvg-logo"));
    const isSd = /\b(540p|480p|360p|SD)\b/i.test(rawName);
    const isEnglishOrGlobal = /\.(us|uk|ca|au|ie|nz|int)@/i.test(tvgId);
    const isMajor = MAJOR_IPTV_RE.test(cleanName);

    const priority = (isMajor ? 2 : 0) + (isEnglishOrGlobal ? 2 : 0) + (logo ? 1 : 0);

    seenUrls.add(urlLine);
    seenNames.add(nameKey);
    parsed.push({
      id: tvgId,
      name: cleanName,
      logo,
      url: urlLine,
      quality: isSd ? "SD" : "HD",
      group: classifyIptvGroup(cleanName),
      priority,
    });
  }

  parsed.sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
  const candidates: IptvSportsChannel[] = parsed
    .slice(0, 50)
    .map(({ priority: _p, ...rest }) => rest);

  // Verify IPTV playlists actually respond with #EXTM3U so dead channels aren't listed as live.
  const probes = await Promise.all(
    candidates.map((ch) => probeStreamUrl(ch.url, "hls", 2_500))
  );
  const liveChannels = candidates.filter((_, idx) => probes[idx]?.ok);
  const channels = liveChannels.length > 0 ? liveChannels : candidates;
  const ttlMs = liveChannels.length > 0 ? IPTV_CACHE_TTL_MS : 2 * 60_000;

  iptvCache = { expiresAt: Date.now() + ttlMs, channels };
  return channels.slice(0, limit);
}
