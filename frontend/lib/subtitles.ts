export interface SubtitleTrack {
  id: string;
  lang: string;
  langLabel: string;
  label: string;
  url: string;
  source: "torrent" | "opensubtitles" | "local";
  releaseName?: string;
}

const LANGUAGE_MAP: Record<string, { code: string; label: string }> = {
  eng: { code: "en", label: "English" },
  en: { code: "en", label: "English" },
  spa: { code: "es", label: "Spanish" },
  es: { code: "es", label: "Spanish" },
  fre: { code: "fr", label: "French" },
  fra: { code: "fr", label: "French" },
  fr: { code: "fr", label: "French" },
  ger: { code: "de", label: "German" },
  deu: { code: "de", label: "German" },
  de: { code: "de", label: "German" },
  ita: { code: "it", label: "Italian" },
  it: { code: "it", label: "Italian" },
  por: { code: "pt", label: "Portuguese" },
  pob: { code: "pt", label: "Portuguese (BR)" },
  pt: { code: "pt", label: "Portuguese" },
  tgl: { code: "tl", label: "Filipino / Tagalog" },
  fil: { code: "tl", label: "Filipino / Tagalog" },
  tl: { code: "tl", label: "Filipino / Tagalog" },
  ind: { code: "id", label: "Indonesian" },
  id: { code: "id", label: "Indonesian" },
  may: { code: "ms", label: "Malay" },
  msa: { code: "ms", label: "Malay" },
  jpn: { code: "ja", label: "Japanese" },
  ja: { code: "ja", label: "Japanese" },
  kor: { code: "ko", label: "Korean" },
  ko: { code: "ko", label: "Korean" },
  chi: { code: "zh", label: "Chinese" },
  zho: { code: "zh", label: "Chinese" },
  zht: { code: "zh", label: "Chinese (Traditional)" },
  zh: { code: "zh", label: "Chinese" },
  ara: { code: "ar", label: "Arabic" },
  ar: { code: "ar", label: "Arabic" },
  hin: { code: "hi", label: "Hindi" },
  hi: { code: "hi", label: "Hindi" },
  rus: { code: "ru", label: "Russian" },
  ru: { code: "ru", label: "Russian" },
  dut: { code: "nl", label: "Dutch" },
  nld: { code: "nl", label: "Dutch" },
  nl: { code: "nl", label: "Dutch" },
  tur: { code: "tr", label: "Turkish" },
  tr: { code: "tr", label: "Turkish" },
  vie: { code: "vi", label: "Vietnamese" },
  vi: { code: "vi", label: "Vietnamese" },
  tha: { code: "th", label: "Thai" },
  th: { code: "th", label: "Thai" },
  pol: { code: "pl", label: "Polish" },
  pl: { code: "pl", label: "Polish" },
  swe: { code: "sv", label: "Swedish" },
  sv: { code: "sv", label: "Swedish" },
  nor: { code: "no", label: "Norwegian" },
  dan: { code: "da", label: "Danish" },
  fin: { code: "fi", label: "Finnish" },
  rum: { code: "ro", label: "Romanian" },
  ron: { code: "ro", label: "Romanian" },
  ell: { code: "el", label: "Greek" },
  gre: { code: "el", label: "Greek" },
  heb: { code: "he", label: "Hebrew" },
  hun: { code: "hu", label: "Hungarian" },
  cze: { code: "cs", label: "Czech" },
  ces: { code: "cs", label: "Czech" },
  ukr: { code: "uk", label: "Ukrainian" },
  bul: { code: "bg", label: "Bulgarian" },
  hrv: { code: "hr", label: "Croatian" },
  srp: { code: "sr", label: "Serbian" },
  scc: { code: "sr", label: "Serbian" },
};

export function normalizeSubtitleLang(rawLang?: string): {
  code: string;
  label: string;
} {
  const key = (rawLang || "").trim().toLowerCase();
  if (LANGUAGE_MAP[key]) return LANGUAGE_MAP[key];
  if (!key) return { code: "en", label: "English" };
  return {
    code: key.slice(0, 2),
    label: key.toUpperCase(),
  };
}

function parseTimestampMs(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":");
  if (parts.length === 3) {
    const hours = Number.parseInt(parts[0], 10) || 0;
    const mins = Number.parseInt(parts[1], 10) || 0;
    const secs = Number.parseFloat(parts[2]) || 0;
    return Math.round((hours * 3600 + mins * 60 + secs) * 1000);
  }
  if (parts.length === 2) {
    const mins = Number.parseInt(parts[0], 10) || 0;
    const secs = Number.parseFloat(parts[1]) || 0;
    return Math.round((mins * 60 + secs) * 1000);
  }
  return 0;
}

function formatTimestampVtt(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3_600_000);
  const mins = Math.floor((clamped % 3_600_000) / 60_000);
  const secs = Math.floor((clamped % 60_000) / 1000);
  const millis = clamped % 1000;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

const TIMING_LINE_RE =
  /^(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})(.*)$/;

/**
 * Convert SRT or WebVTT text into clean, browser-ready WebVTT.
 * Optionally shifts all cue timestamps by `offsetSeconds` (positive = later, negative = earlier).
 */
export function convertSrtToVtt(input: string, offsetSeconds = 0): string {
  const normalized = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();

  if (!normalized) return "WEBVTT\n\n";

  const offsetMs = Math.round(offsetSeconds * 1000);
  const lines = normalized.split("\n");
  const out: string[] = ["WEBVTT", ""];

  let i = 0;
  // Skip existing WEBVTT header line if present
  if (/^WEBVTT/i.test(lines[0] || "")) {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "") {
      i++;
    }
  }

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Skip NOTE blocks in VTT
    if (/^NOTE\b/i.test(line)) {
      while (i < lines.length && lines[i].trim() !== "") {
        i++;
      }
      continue;
    }

    // Look for a cue timing line (either current line or next line after a numeric cue index)
    let timingMatch = TIMING_LINE_RE.exec(line);
    if (!timingMatch && /^\d+$/.test(line) && i + 1 < lines.length) {
      const nextMatch = TIMING_LINE_RE.exec(lines[i + 1].trim());
      if (nextMatch) {
        timingMatch = nextMatch;
        i++;
      }
    }

    if (!timingMatch) {
      i++;
      continue;
    }

    const startMs = parseTimestampMs(timingMatch[1]) + offsetMs;
    const endMs = parseTimestampMs(timingMatch[2]) + offsetMs;
    const settings = (timingMatch[3] || "").trim();

    i++;
    const cueTextLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "") {
      // Strip ASS/SSA positioning tags like {\an8} while preserving basic HTML tags (<i>, <b>, <u>)
      const cleanedLine = lines[i]
        .replace(/\{\\[^}]*\}/g, "")
        .replace(/<\/?font[^>]*>/gi, "");
      cueTextLines.push(cleanedLine);
      i++;
    }

    // Drop cues shifted completely before 00:00:00.000
    if (endMs <= 0 || cueTextLines.length === 0) {
      continue;
    }

    const safeStart = Math.max(0, startMs);
    const safeEnd = Math.max(safeStart + 100, endMs);
    const timingOut = `${formatTimestampVtt(safeStart)} --> ${formatTimestampVtt(safeEnd)}${settings ? ` ${settings}` : ""}`;
    out.push(timingOut, ...cueTextLines, "");
  }

  return out.join("\n");
}

/**
 * Shift timestamps of an already-normalized WebVTT string cleanly in memory.
 */
export function shiftVttTimestamps(vtt: string, offsetSeconds: number): string {
  if (!offsetSeconds) return vtt;
  return convertSrtToVtt(vtt, offsetSeconds);
}
