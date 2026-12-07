export const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || ""
).replace(/\/$/, "");

/**
 * Optional comma-separated list of backend origins for horizontal hash-sharding
 * (e.g. `https://s1.example,https://s2.example`). Falls back to `BACKEND_URL` when unset.
 */
export const BACKEND_URLS: string[] = (
  process.env.NEXT_PUBLIC_BACKEND_URLS || ""
)
  .split(",")
  .map((u) => u.trim().replace(/\/$/, ""))
  .filter(Boolean);

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministically pick a backend origin for a torrent hash/key so every viewer
 * watching the same torrent hits the same node (maximizing torrent & FFmpeg cache reuse).
 */
export function resolveBackendOriginForHash(hashKey?: string | null): string {
  if (BACKEND_URLS.length === 0) return BACKEND_URL;
  if (BACKEND_URLS.length === 1 || !hashKey) return BACKEND_URLS[0];
  const normalized = hashKey.trim().toLowerCase();
  if (!normalized) return BACKEND_URLS[0];
  return BACKEND_URLS[fnv1aHash(normalized) % BACKEND_URLS.length];
}

/**
 * Resolve a backend API path (e.g. `/api/video/:hash` or `/api/torrent-subtitles/...`)
 * against `NEXT_PUBLIC_BACKEND_URL` when set (direct HTTPS streaming in production),
 * or leave it relative for local dev / Next.js rewrites.
 */
export function resolveBackendUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return pathOrUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = BACKEND_URL || BACKEND_URLS[0] || "";
  if (!origin) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

/**
 * Resolve a backend API path against the shard assigned to `hashKey` when
 * `NEXT_PUBLIC_BACKEND_URLS` is configured, or `BACKEND_URL` on single-node deploys.
 */
export function resolveBackendUrlForHash(
  pathOrUrl: string,
  hashKey?: string | null,
): string {
  if (!pathOrUrl) return pathOrUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = resolveBackendOriginForHash(hashKey);
  if (!origin) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}
