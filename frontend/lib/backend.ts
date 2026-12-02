export const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || ""
).replace(/\/$/, "");

/**
 * Resolve a backend API path (e.g. `/api/video/:hash` or `/api/torrent-subtitles/...`)
 * against `NEXT_PUBLIC_BACKEND_URL` when set (direct HTTPS streaming in production),
 * or leave it relative for local dev / Next.js rewrites.
 */
export function resolveBackendUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return pathOrUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (!BACKEND_URL) return pathOrUrl;
  return `${BACKEND_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}
