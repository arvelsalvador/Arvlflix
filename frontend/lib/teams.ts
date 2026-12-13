import teamsData from "./teams-data.json";

export interface StoredTeam {
  espnId: string;
  aliases: string[];
  logoUrl: string | null;
  color: string | null;
  altColor: string | null;
  leagueSlugs: string[];
}

const STRIP_TOKENS = new Set(["fc", "afc", "cf", "sc", "ac", "sv", "1"]);

/**
 * Lowercase, fold diacritics, strip punctuation and common club suffix
 * tokens (FC/AFC/CF/SC/AC/SV/1.), collapse whitespace.
 */
export function normalizeTeamName(name: string): string {
  const folded = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, " ");
  return folded
    .split(/\s+/)
    .filter((tok) => tok.length > 0 && !STRIP_TOKENS.has(tok))
    .join(" ")
    .trim();
}

interface TeamsDataFile {
  generatedAt: string | null;
  teams: StoredTeam[];
}

const TEAMS: StoredTeam[] = (teamsData as TeamsDataFile).teams ?? [];

const byAlias = new Map<string, StoredTeam | null>();
const byEspnId = new Map<string, StoredTeam>();
const normalizedEntries: Array<{ team: StoredTeam; aliases: string[] }> = [];

for (const team of TEAMS) {
  byEspnId.set(team.espnId, team);
  const normalizedAliases = [...new Set(team.aliases.map(normalizeTeamName).filter(Boolean))];
  normalizedEntries.push({ team, aliases: normalizedAliases });
  for (const alias of normalizedAliases) {
    const existing = byAlias.get(alias);
    // Ambiguous aliases (claimed by two different teams) never resolve.
    if (existing && existing.espnId !== team.espnId) {
      byAlias.set(alias, null);
    } else if (!byAlias.has(alias)) {
      byAlias.set(alias, team);
    }
  }
}

/**
 * Exact normalised-alias match, then unique prefix match, else null.
 * Ambiguous matches return null at request time (the sync script is the
 * only place that throws on ambiguity).
 */
export function resolveTeam(name: string): StoredTeam | null {
  const query = normalizeTeamName(name);
  if (!query) return null;

  const exact = byAlias.get(query);
  if (exact !== undefined) return exact; // StoredTeam, or null when ambiguous

  const prefixMatches = new Map<string, StoredTeam>();
  for (const { team, aliases } of normalizedEntries) {
    if (aliases.some((a) => a.startsWith(query) || query.startsWith(a))) {
      prefixMatches.set(team.espnId, team);
    }
  }
  if (prefixMatches.size === 1) {
    return [...prefixMatches.values()][0] ?? null;
  }
  return null;
}

export function getTeamByEspnId(espnId: string): StoredTeam | null {
  return byEspnId.get(espnId) ?? null;
}
