import { resolveEmbed } from './ppv.js';
import { sportsStore, type SportsSourceRow } from './store.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0';
const PROBE_CONCURRENCY = 8;

const WAF_SERVER_RE = /cloudflare|ddos-guard|sucuri|akamai|imperva/i;

export function isResponseAcceptable(
  response: Pick<Response, 'status' | 'headers'>,
  isHls: boolean
): boolean {
  const { status, headers } = response;
  if (status >= 200 && status < 300) return true;
  if (isHls) return false;

  // Rate limits or temporary overload may still succeed in the user's browser.
  if (status === 429 || status === 503) return true;

  // Only treat 403 as acceptable when it looks like a bot/WAF challenge
  // (e.g. Cloudflare) rather than a hard origin 403 (e.g. bare nginx).
  if (status === 403) {
    const server = headers.get('server') ?? '';
    const cfMitigated = headers.get('cf-mitigated');
    const cfRay = headers.get('cf-ray');
    return Boolean(cfMitigated || cfRay || WAF_SERVER_RE.test(server));
  }

  return false;
}

async function checkUrlReachable(url: string): Promise<boolean> {
  const isHls = /\.m3u8(\?|$)/i.test(url);

  try {
    const head = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(8_000),
    });
    if (isResponseAcceptable(head, isHls)) return true;
    if (head.status !== 403 && head.status !== 405 && head.status !== 501) {
      return false;
    }
  } catch {
    // Fall back to GET if HEAD fails
  }

  try {
    const get = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(8_000),
    });
    // Cancel body immediately so we don't buffer large pages/streams
    await get.body?.cancel().catch(() => {});
    return isResponseAcceptable(get, isHls);
  } catch {
    return false;
  }
}

async function probeSource(s: SportsSourceRow): Promise<boolean> {
  const ok = await checkUrlReachable(s.embed_url);
  if (!ok) {
    if (s.provider === 'ppv' && s.source_id) {
      const fresh = await resolveEmbed(s.source_id);
      if (fresh && fresh !== s.embed_url) {
        sportsStore.updateSourceEmbedUrl(s.id, fresh);
        return true;
      }
    }
    sportsStore.updateSourceHealth(s.id, false);
  } else {
    sportsStore.updateSourceHealth(s.id, true);
  }
  return false;
}

export async function probeAll(): Promise<{ probed: number; refreshed: number; pruned: number }> {
  const sources = sportsStore.getAllSources();
  let refreshed = 0;

  for (let i = 0; i < sources.length; i += PROBE_CONCURRENCY) {
    const batch = sources.slice(i, i + PROBE_CONCURRENCY);
    const results = await Promise.all(batch.map((s) => probeSource(s)));
    for (const wasRefreshed of results) {
      if (wasRefreshed) refreshed += 1;
    }
  }

  const pruned = sportsStore.pruneDeadSources();
  if (sources.length > 0 || pruned > 0) {
    console.log(
      `[sports:health] probed ${sources.length} sources, refreshed ${refreshed}, pruned ${pruned}`
    );
  }
  return { probed: sources.length, refreshed, pruned };
}
