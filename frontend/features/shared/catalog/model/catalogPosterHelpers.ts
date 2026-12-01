import { FALLBACK_POSTER_GRADIENTS } from "./catalogConstants";

/** "John Wick: Chapter 3 – Parabellum" -> "John Wick" */
export function shortTitle(title: string): string {
  return title.split(/\s*[:–—]\s*|\s+-\s+/)[0] || title;
}

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return hash;
}

/** Same id always gives the same gradient. Works with number or string ids. */
export function getFallbackGradient(id: number | string): string {
  const n = typeof id === "number" ? id : hashId(id);
  return FALLBACK_POSTER_GRADIENTS[Math.abs(n) % FALLBACK_POSTER_GRADIENTS.length];
}
