const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const PROBE_OK_TTL_MS = 60_000;
const PROBE_FAIL_TTL_MS = 45_000;
const PROBE_CACHE_MAX = 500;
const DEFAULT_PROBE_TIMEOUT_MS = 4_000;

export interface StreamProbeResult {
  url: string;
  ok: boolean;
  status: number | null;
  reason?: string;
}

const probeCache = new Map<string, { expiresAt: number; result: StreamProbeResult }>();

/**
 * Validate that a URL is a public http/https URL (blocks loopback/private/link-local hosts).
 */
export function validatePublicStreamUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return null;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "::1" ||
    host === "::" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  ) {
    return null;
  }

  // Block IPv4 private, loopback, link-local, and CGNAT ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return null;
    }
  }

  return parsed;
}

export function isFramingBlocked(headers: Headers): string | null {
  const xfo = (headers.get("x-frame-options") ?? "").trim().toLowerCase();
  if (xfo === "deny" || xfo === "sameorigin") {
    return `Blocked by X-Frame-Options: ${xfo}`;
  }

  const csp = headers.get("content-security-policy") ?? "";
  const match = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (match) {
    const directive = match[1].trim().toLowerCase();
    if (directive === "'none'" || directive === "'self'") {
      return `Blocked by CSP frame-ancestors: ${directive}`;
    }
  }

  return null;
}

function setCachedProbe(key: string, result: StreamProbeResult) {
  if (probeCache.size >= PROBE_CACHE_MAX) {
    const firstKey = probeCache.keys().next().value;
    if (firstKey !== undefined) probeCache.delete(firstKey);
  }
  const ttl = result.ok ? PROBE_OK_TTL_MS : PROBE_FAIL_TTL_MS;
  probeCache.set(key, { expiresAt: Date.now() + ttl, result });
}

export async function probeStreamUrl(
  rawUrl: string,
  kind: "hls" | "embed",
  timeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch
): Promise<StreamProbeResult> {
  const parsed = validatePublicStreamUrl(rawUrl);
  if (!parsed) {
    return { url: rawUrl, ok: false, status: null, reason: "Invalid or blocked URL" };
  }

  const normalizedUrl = parsed.toString();
  const cacheKey = `${kind}:${normalizedUrl}`;
  const cached = probeCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }

  const finish = (result: StreamProbeResult) => {
    setCachedProbe(cacheKey, result);
    return result;
  };

  try {
    if (kind === "hls") {
      const res = await fetchImpl(normalizedUrl, {
        method: "GET",
        headers: {
          "User-Agent": UA,
          Accept: "application/vnd.apple.mpegurl, application/x-mpegURL, */*",
        },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        return finish({
          url: rawUrl,
          ok: false,
          status: res.status,
          reason: `Upstream HTTP ${res.status}`,
        });
      }

      const text = await res.text();
      if (!text.trimStart().startsWith("#EXTM3U")) {
        return finish({
          url: rawUrl,
          ok: false,
          status: res.status,
          reason: "Response is not a valid HLS playlist",
        });
      }

      return finish({ url: rawUrl, ok: true, status: res.status });
    }

    // Embed probe: try HEAD first, fall back to GET if HEAD is rejected
    let res = await fetchImpl(normalizedUrl, {
      method: "HEAD",
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetchImpl(normalizedUrl, {
        method: "GET",
        headers: { "User-Agent": UA, Accept: "text/html,*/*" },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    }

    if (!res.ok) {
      return finish({
        url: rawUrl,
        ok: false,
        status: res.status,
        reason: `Embed HTTP ${res.status}`,
      });
    }

    const frameErr = isFramingBlocked(res.headers);
    if (frameErr) {
      return finish({
        url: rawUrl,
        ok: false,
        status: res.status,
        reason: frameErr,
      });
    }

    return finish({ url: rawUrl, ok: true, status: res.status });
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return finish({
      url: rawUrl,
      ok: false,
      status: null,
      reason: isTimeout ? "Connection timed out" : "Server unreachable",
    });
  }
}

export function clearProbeCache() {
  probeCache.clear();
}

/**
 * Rewrite relative and absolute URLs inside an M3U8 playlist so segments,
 * variant playlists, and encryption keys all flow through the local HLS proxy.
 */
export function rewriteM3u8Playlist(
  playlist: string,
  baseUrl: string,
  proxyPrefix = "/api/sports/hls?url="
): string {
  const resolveAndProxy = (target: string): string => {
    const trimmed = target.trim();
    if (!trimmed) return target;
    try {
      const resolved = new URL(trimmed, baseUrl).toString();
      if (!validatePublicStreamUrl(resolved)) return target;
      return `${proxyPrefix}${encodeURIComponent(resolved)}`;
    } catch {
      return target;
    }
  };

  return playlist
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        // Rewrite URI="..." attributes inside tags like #EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA
        return line.replace(/URI="([^"]+)"/gi, (_m, uri: string) => {
          return `URI="${resolveAndProxy(uri)}"`;
        });
      }
      return resolveAndProxy(trimmed);
    })
    .join("\n");
}
