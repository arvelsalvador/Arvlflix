/**
 * Sync ESPN team crests/aliases/colours into frontend/lib/teams-data.json.
 *
 * Idempotent: merges by espnId, preserves teams from leagues that fail to
 * fetch, writes stable-sorted JSON so a no-change run produces no diff.
 * Safe to run weekly from cron: `npx tsx scripts/sync-team-crests.ts`
 * (from frontend/), then commit the JSON.
 *
 * Unresolved/unusable teams are logged (append, deduped) to
 * logs/unresolved-teams.log instead of failing the run. Ambiguous primary
 * aliases across different teams are the one hard error.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeTeamName, type StoredTeam } from "../lib/teams";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// ESPN soccer league slug -> provider label (label kept for log readability).
const LEAGUE_SLUGS: Record<string, string> = {
  "eng.1": "PL",
  "eng.2": "Championship",
  "esp.1": "LaLiga",
  "ita.1": "Serie A",
  "ger.1": "Bundesliga",
  "fra.1": "Ligue 1",
  "ned.1": "Eredivisie",
  "usa.1": "MLS",
  "uefa.champions": "Champions League",
  "uefa.europa": "Europa League",
  // Cup rosters so cup fixtures resolve too.
  "eng.fa": "FA Cup",
  "esp.copa_del_rey": "Copa del Rey",
  "ita.coppa_italia": "Coppa Italia",
  "ger.dfb_pokal": "DFB-Pokal",
};

interface EspnTeamEntry {
  team?: {
    id?: string | number;
    displayName?: string;
    shortDisplayName?: string;
    abbreviation?: string;
    nickname?: string;
    color?: string | null;
    alternateColor?: string | null;
    logos?: Array<{ href?: string }>;
  };
}

interface EspnTeamsResponse {
  sports?: Array<{
    leagues?: Array<{ teams?: EspnTeamEntry[] }>;
  }>;
}

interface TeamsDataFile {
  generatedAt: string | null;
  teams: StoredTeam[];
}

const FRONTEND_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_PATH = join(FRONTEND_DIR, "lib", "teams-data.json");
const LOG_PATH = join(FRONTEND_DIR, "logs", "unresolved-teams.log");

const loggedLines = new Set<string>(existsSync(LOG_PATH) ? readFileSync(LOG_PATH, "utf8").split(/\r?\n/) : []);
function logUnresolved(line: string): void {
  if (loggedLines.has(line)) return;
  loggedLines.add(line);
  mkdirSync(dirname(LOG_PATH), { recursive: true });
  appendFileSync(LOG_PATH, `${line}\n`, "utf8");
}

function loadExisting(): Map<string, StoredTeam> {
  const map = new Map<string, StoredTeam>();
  if (!existsSync(DATA_PATH)) return map;
  try {
    const parsed = JSON.parse(readFileSync(DATA_PATH, "utf8")) as TeamsDataFile;
    for (const team of parsed.teams ?? []) {
      if (team?.espnId) map.set(String(team.espnId), team);
    }
  } catch {
    // Corrupt/empty snapshot: start fresh rather than fail the sync.
  }
  return map;
}

function hexOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/^#/, "").toLowerCase();
  return /^[0-9a-f]{6}$/.test(trimmed) ? trimmed : null;
}

/**
 * Duplicate display names are a hard error in the sync script only.
 * Short-name collisions (e.g. abbreviation "CEL" for both Celta and
 * Celtic) are expected across leagues: runtime resolution returns null
 * for those, so here they are only logged.
 */
function assertNoAmbiguousPrimaryAliases(teams: StoredTeam[]): void {
  const displayClaims = new Map<string, string>();
  const shortClaims = new Map<string, string>();
  for (const team of teams) {
    const [displayName, shortName] = team.aliases;
    if (displayName) {
      const key = normalizeTeamName(displayName);
      const owner = displayClaims.get(key);
      if (key && owner && owner !== team.espnId) {
        throw new Error(
          `Ambiguous display name "${displayName}" (normalized "${key}") claimed by ESPN ids ${owner} and ${team.espnId}`
        );
      }
      if (key) displayClaims.set(key, team.espnId);
    }
    if (shortName) {
      const key = normalizeTeamName(shortName);
      const owner = shortClaims.get(key);
      if (key && owner && owner !== team.espnId) {
        logUnresolved(`ambiguous-short-alias "${shortName}" espnIds=${owner},${team.espnId}`);
      }
      if (key && !shortClaims.has(key)) shortClaims.set(key, team.espnId);
    }
  }
}

async function fetchLeagueTeams(slug: string): Promise<StoredTeam[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`ESPN ${slug} HTTP ${res.status}`);
  const data = (await res.json()) as EspnTeamsResponse;
  const entries = data.sports?.[0]?.leagues?.[0]?.teams ?? [];

  const teams: StoredTeam[] = [];
  for (const entry of entries) {
    const t = entry.team;
    if (!t?.id) continue;
    const espnId = String(t.id);
    const aliases = [...new Set(
      [t.displayName, t.shortDisplayName, t.abbreviation, t.nickname]
        .map((a) => a?.trim())
        .filter((a): a is string => Boolean(a))
    )];
    const logoUrl = t.logos?.[0]?.href ?? null;
    const color = hexOrNull(t.color);
    const altColor = hexOrNull(t.alternateColor);
    if (!logoUrl) logUnresolved(`no-logo espnId=${espnId} name=${t.displayName ?? "?"} league=${slug}`);
    if (!color) logUnresolved(`no-color espnId=${espnId} name=${t.displayName ?? "?"} league=${slug}`);
    teams.push({ espnId, aliases, logoUrl, color, altColor, leagueSlugs: [slug] });
  }
  return teams;
}

async function main(): Promise<void> {
  const merged = loadExisting();
  let failures = 0;

  for (const [slug, label] of Object.entries(LEAGUE_SLUGS)) {
    try {
      const fetched = await fetchLeagueTeams(slug);
      for (const team of fetched) {
        const prev = merged.get(team.espnId);
        merged.set(team.espnId, {
          ...team,
          leagueSlugs: [...new Set([...(prev?.leagueSlugs ?? []), slug])].sort(),
        });
      }
      console.log(`${slug} (${label}): ${fetched.length} teams`);
    } catch (err) {
      failures += 1;
      console.error(`${slug} (${label}) FAILED: ${err instanceof Error ? err.message : String(err)} — keeping previous entries`);
    }
  }

  const teams = [...merged.values()].sort(
    (a, b) => Number(a.espnId) - Number(b.espnId) || a.espnId.localeCompare(b.espnId)
  );
  assertNoAmbiguousPrimaryAliases(teams);

  if (existsSync(DATA_PATH)) {
    try {
      const existing = JSON.parse(readFileSync(DATA_PATH, "utf8")) as TeamsDataFile;
      if (JSON.stringify(existing.teams ?? []) === JSON.stringify(teams)) {
        console.log("No changes; teams-data.json untouched");
        return;
      }
    } catch {
      // Fall through and rewrite a corrupt snapshot.
    }
  }

  const payload: TeamsDataFile = { generatedAt: new Date().toISOString(), teams };
  writeFileSync(DATA_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`Wrote ${teams.length} teams to ${DATA_PATH}${failures ? ` (${failures} league(s) failed, stale entries kept)` : ""}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
