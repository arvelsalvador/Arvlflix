import type { SportsEventRow } from './store.js';

export interface YoutubeHighlightVideo {
  videoId: string;
  title: string;
  channel: string;
  duration: string | null;
  thumbnail: string;
  published: string | null;
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const CACHE_TTL_MS = 15 * 60 * 1000;

const youtubeCache = new Map<
  string,
  { expiresAt: number; videos: YoutubeHighlightVideo[] }
>();

const OFFICIAL_CHANNELS = new Set([
  'nba',
  'nfl',
  'nhl',
  'ufc',
  'dazn boxing',
  'top rank boxing',
  'premier boxing champions',
  'matchroom boxing',
  'espn',
  'sportsnet',
  'house of highlights',
  'bleacher report',
  'tnt',
  'fox sports',
]);

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function teamKeywords(name: string, abbr?: string | null): string[] {
  const norm = normalize(name);
  const parts = norm.split(' ').filter(Boolean);
  const out = new Set<string>();
  if (norm) out.add(norm);
  if (parts.length > 0) {
    const last = parts[parts.length - 1];
    if (last.length >= 3) out.add(last);
  }
  if (parts.length >= 2) {
    const city = parts.slice(0, -1).join(' ');
    if (city.length >= 4) out.add(city);
  }
  if (abbr && abbr.length >= 2) out.add(normalize(abbr));
  return [...out];
}

function titleMatchesTeam(normTitle: string, keywords: string[]): boolean {
  const padded = ` ${normTitle} `;
  return keywords.some((kw) =>
    kw.length <= 4 ? padded.includes(` ${kw} `) : normTitle.includes(kw)
  );
}

function parseDurationSeconds(text: string | null): number | null {
  if (!text) return null;
  const parts = text.split(':').map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function formatUsEasternDate(isoDate: string): {
  longDate: string;
  shortDate: string;
  monthLong: string;
  monthShort: string;
  day: string;
} | null {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return null;
  const d = new Date(ts);
  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...opts }).format(d);
  const monthLong = fmt({ month: 'long' });
  const monthShort = fmt({ month: 'short' });
  const day = fmt({ day: 'numeric' });
  const year = fmt({ year: 'numeric' });
  return {
    longDate: `${monthLong} ${day} ${year}`,
    shortDate: `${monthShort} ${day} ${year}`,
    monthLong: monthLong.toLowerCase(),
    monthShort: monthShort.toLowerCase(),
    day,
  };
}

interface RawYtVideo {
  videoId: string;
  title: string;
  channel: string;
  duration: string | null;
  published: string | null;
}

function extractYoutubeVideos(html: string): RawYtVideo[] {
  const marker = 'var ytInitialData = ';
  const start = html.indexOf(marker);
  if (start < 0) return [];
  const end = html.indexOf(';</script>', start);
  if (end < 0) return [];

  let data: unknown;
  try {
    data = JSON.parse(html.slice(start + marker.length, end));
  } catch {
    return [];
  }

  const root = data as {
    contents?: {
      twoColumnSearchResultsRenderer?: {
        primaryContents?: {
          sectionListRenderer?: {
            contents?: Array<{
              itemSectionRenderer?: {
                contents?: Array<{
                  videoRenderer?: {
                    videoId?: string;
                    title?: { runs?: Array<{ text?: string }> };
                    ownerText?: { runs?: Array<{ text?: string }> };
                    lengthText?: { simpleText?: string };
                    publishedTimeText?: { simpleText?: string };
                  };
                }>;
              };
            }>;
          };
        };
      };
    };
  };

  const sections =
    root?.contents?.twoColumnSearchResultsRenderer?.primaryContents
      ?.sectionListRenderer?.contents ?? [];

  const seen = new Set<string>();
  const results: RawYtVideo[] = [];

  for (const sec of sections) {
    for (const item of sec?.itemSectionRenderer?.contents ?? []) {
      const v = item?.videoRenderer;
      if (!v?.videoId || seen.has(v.videoId)) continue;
      seen.add(v.videoId);
      const title = v.title?.runs?.map((r) => r.text ?? '').join('').trim() ?? '';
      if (!title) continue;
      results.push({
        videoId: v.videoId,
        title,
        channel: v.ownerText?.runs?.[0]?.text?.trim() ?? 'YouTube',
        duration: v.lengthText?.simpleText?.trim() ?? null,
        published: v.publishedTimeText?.simpleText?.trim() ?? null,
      });
    }
  }

  return results;
}

export async function fetchYoutubeHighlights(
  event: Pick<
    SportsEventRow,
    'slug' | 'league' | 'home' | 'away' | 'home_abbr' | 'away_abbr' | 'starts_at'
  >
): Promise<YoutubeHighlightVideo[]> {
  const cached = youtubeCache.get(event.slug);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.videos;
  }

  const dateInfo = formatUsEasternDate(event.starts_at);
  const queryParts = [
    event.away,
    'vs',
    event.home,
    'Full Game Highlights',
    event.league.toUpperCase(),
  ];
  if (dateInfo) {
    queryParts.push(dateInfo.longDate);
  }

  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    queryParts.join(' ')
  )}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (!res?.ok) return [];

  const html = await res.text().catch(() => '');
  const rawVideos = extractYoutubeVideos(html);
  if (rawVideos.length === 0) return [];

  const homeKeys = teamKeywords(event.home, event.home_abbr);
  const awayKeys = teamKeywords(event.away, event.away_abbr);

  const scored: Array<{ score: number; video: YoutubeHighlightVideo }> = [];

  for (const v of rawVideos) {
    const normTitle = normalize(v.title);
    if (!titleMatchesTeam(normTitle, homeKeys) || !titleMatchesTeam(normTitle, awayKeys)) {
      continue;
    }

    let score = 0;
    const lowerChannel = v.channel.toLowerCase();
    if (OFFICIAL_CHANNELS.has(lowerChannel)) score += 60;
    if (lowerChannel === event.league.toLowerCase()) score += 40;
    if (/\bfull game highlights\b/i.test(v.title)) score += 35;
    else if (/\b(game highlights|highlights|recap)\b/i.test(v.title)) score += 15;

    if (dateInfo) {
      const hasDate =
        normTitle.includes(`${dateInfo.monthLong} ${dateInfo.day}`) ||
        normTitle.includes(`${dateInfo.monthShort} ${dateInfo.day}`);
      if (hasDate) score += 45;
    }

    if (v.published && /\b(\d+\s*(m|min|h|hr|hour|d|day)|yesterday)\b/i.test(v.published)) {
      if (/\b(m|min|h|hr|hour)\b/i.test(v.published) || /\b[12]\s*d(ay)?\b/i.test(v.published)) {
        score += 25;
      }
    }

    const durSec = parseDurationSeconds(v.duration);
    if (durSec !== null) {
      if (durSec >= 180 && durSec <= 1500) score += 20;
      else if (durSec < 60) score -= 40;
      else if (durSec > 2400) score -= 20;
    }

    scored.push({
      score,
      video: {
        videoId: v.videoId,
        title: v.title,
        channel: v.channel,
        duration: v.duration,
        thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        published: v.published,
      },
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const videos = scored.slice(0, 4).map((item) => item.video);

  const now = Date.now();
  for (const [k, entry] of youtubeCache.entries()) {
    if (now >= entry.expiresAt) youtubeCache.delete(k);
  }
  youtubeCache.set(event.slug, {
    expiresAt: now + CACHE_TTL_MS,
    videos,
  });

  return videos;
}
