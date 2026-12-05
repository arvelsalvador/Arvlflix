"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type {
  MatchAnalytics,
  MatchLeaderEntry,
  MatchStatComparison,
  MatchTeamAnalytics,
} from "@/lib/sports";

interface MatchAnalyticsPanelProps {
  slug: string;
  initialAnalytics: MatchAnalytics | null;
  autoRefreshLive?: boolean;
  compact?: boolean;
}

function TeamAvatar({
  team,
  size = 44,
}: {
  team: MatchTeamAnalytics;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  if (team.logo && !failed) {
    return (
      <Image
        src={team.logo}
        alt={team.name}
        width={size}
        height={size}
        unoptimized
        onError={() => setFailed(true)}
        className="shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#13254d] text-xs font-extrabold text-white"
      style={{ width: size, height: size }}
    >
      {team.abbr.slice(0, 3)}
    </div>
  );
}

function PlayerAvatar({ leader }: { leader: MatchLeaderEntry }) {
  const [failed, setFailed] = useState(false);
  const initials = leader.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (leader.headshot && !failed) {
    return (
      <Image
        src={leader.headshot}
        alt={leader.name}
        width={34}
        height={34}
        unoptimized
        onError={() => setFailed(true)}
        className="size-8.5 shrink-0 rounded-full border border-white/15 bg-[#102043] object-cover"
      />
    );
  }

  return (
    <div className="flex size-8.5 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#13254d] text-[10px] font-bold text-slate-200">
      {initials}
    </div>
  );
}

function StatComparisonRow({ stat }: { stat: MatchStatComparison }) {
  const h = stat.homeNumeric;
  const a = stat.awayNumeric;

  let homeLeads = false;
  let awayLeads = false;
  let homeWidth = 50;
  let awayWidth = 50;

  if (h !== null && a !== null && h !== a) {
    if (stat.higherIsBetter) {
      homeLeads = h > a;
      awayLeads = a > h;
    } else {
      homeLeads = h < a;
      awayLeads = a < h;
    }

    const total = Math.abs(h) + Math.abs(a);
    if (total > 0) {
      homeWidth = Math.max(8, Math.min(92, (Math.abs(h) / total) * 100));
      awayWidth = 100 - homeWidth;
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
        <span
          className={`font-semibold tabular-nums ${
            homeLeads ? "text-emerald-400" : "text-slate-200"
          }`}
        >
          {stat.homeValue}
        </span>
        <span className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
          {stat.label}
        </span>
        <span
          className={`text-right font-semibold tabular-nums ${
            awayLeads ? "text-emerald-400" : "text-slate-200"
          }`}
        >
          {stat.awayValue}
        </span>
      </div>
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06] gap-0.5">
        <div
          className={`h-full rounded-l-full transition-all duration-500 ${
            homeLeads ? "bg-[#4F8BFF]" : "bg-white/20"
          }`}
          style={{ width: `${homeWidth}%` }}
        />
        <div
          className={`h-full rounded-r-full transition-all duration-500 ${
            awayLeads ? "bg-emerald-400" : "bg-white/20"
          }`}
          style={{ width: `${awayWidth}%` }}
        />
      </div>
    </div>
  );
}

export function MatchAnalyticsSkeleton() {
  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.09] bg-[#0a152e]/80 p-4 sm:p-5 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <div className="h-4 w-36 rounded bg-white/10" />
        <div className="h-4 w-20 rounded bg-white/10" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-2">
        <div className="h-14 rounded-xl bg-white/[0.05] arvl-shimmer" />
        <div className="h-6 w-12 rounded bg-white/10" />
        <div className="h-14 rounded-xl bg-white/[0.05] arvl-shimmer" />
      </div>
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-6 rounded-lg bg-white/[0.05] arvl-shimmer" />
        ))}
      </div>
    </div>
  );
}

export default function MatchAnalyticsPanel({
  slug,
  initialAnalytics,
  autoRefreshLive = false,
  compact = false,
}: MatchAnalyticsPanelProps) {
  const [fetched, setFetched] = useState<{
    slug: string;
    data: MatchAnalytics | null;
  } | null>(null);

  const hasFetchedThisSlug = fetched !== null && fetched.slug === slug;
  const analytics =
    (hasFetchedThisSlug ? fetched.data : null) ?? initialAnalytics;
  const loading = !analytics && !hasFetchedThisSlug;

  // Fetch client-side if not preloaded, and auto-refresh every 30s for live games
  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetch(`/api/sports/events/${encodeURIComponent(slug)}/analytics`, {
        cache: "no-store",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled) {
            setFetched({
              slug,
              data: data && typeof data === "object" ? (data as MatchAnalytics) : null,
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setFetched({ slug, data: null });
          }
        });
    };

    if (!initialAnalytics) {
      load();
    }

    if (!autoRefreshLive) {
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [slug, initialAnalytics, autoRefreshLive]);

  if (loading) {
    return <MatchAnalyticsSkeleton />;
  }

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-white/[0.09] bg-[#0a152e]/75 p-5 text-center text-sm text-slate-400">
        Match analytics are temporarily unavailable for this event.
      </div>
    );
  }

  const { home, away } = analytics.teams;
  const isLive = analytics.status === "in";
  const isEnded = analytics.status === "post";
  const hasLineScores =
    analytics.periods.length > 0 &&
    (home.lineScores.length > 0 || away.lineScores.length > 0);

  return (
    <section
      aria-label="Match Analytics"
      className={`rounded-2xl border border-white/[0.09] bg-[#0a152e]/85 backdrop-blur-md ${
        compact ? "p-4 space-y-4" : "p-4 sm:p-6 space-y-6"
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-6 items-center justify-center rounded-lg bg-[#4F8BFF]/15 text-[#7BA8FF]">
            <svg
              className="size-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 3v18h18" />
              <path d="M18 17V9" />
              <path d="M13 17V5" />
              <path d="M8 17v-3" />
            </svg>
          </span>
          <h2 className="text-sm sm:text-base font-bold tracking-tight text-white">
            Match Analytics
          </h2>
          <span className="rounded-md border border-[#4F8BFF]/25 bg-[#13254d]/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#7BA8FF] uppercase">
            {analytics.league}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
              <span className="size-1.5 animate-pulse rounded-full bg-white" />
              {analytics.statusDetail || "LIVE"}
            </span>
          )}
          {isEnded && (
            <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
              {analytics.statusDetail || "FINAL"}
            </span>
          )}
          {!isLive && !isEnded && analytics.statusDetail && (
            <span className="text-[11px] font-medium text-slate-400">
              {analytics.statusDetail}
            </span>
          )}
        </div>
      </div>

      {/* Matchup Scoreboard & Win/Loss Highlight */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 rounded-xl border border-white/[0.07] bg-[#071024]/80 p-3 sm:p-4">
        {/* Home Team */}
        <div className="flex flex-col items-center text-center min-w-0">
          <TeamAvatar team={home} size={compact ? 40 : 48} />
          <p className="mt-2 truncate max-w-full text-xs sm:text-sm font-bold text-white">
            {home.name}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            {home.record && (
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {home.record}
              </span>
            )}
            {isEnded && home.winner === true && (
              <span className="rounded bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.2 text-[10px] font-bold text-emerald-400">
                WIN
              </span>
            )}
            {isEnded && home.winner === false && (
              <span className="rounded bg-rose-500/10 border border-rose-500/25 px-1.5 py-0.2 text-[10px] font-bold text-rose-400/85">
                LOSS
              </span>
            )}
          </div>
        </div>

        {/* Center Score */}
        <div className="flex flex-col items-center px-1 sm:px-3">
          {home.score !== null && away.score !== null && (isLive || isEnded) ? (
            <div className="flex items-center gap-2 sm:gap-3 font-[family-name:var(--font-poppins)] text-2xl sm:text-3xl font-black tabular-nums">
              <span
                className={
                  isEnded && home.winner === false
                    ? "text-slate-500"
                    : "text-white"
                }
              >
                {home.score}
              </span>
              <span className="text-sm font-semibold text-slate-600">–</span>
              <span
                className={
                  isEnded && away.winner === false
                    ? "text-slate-500"
                    : "text-white"
                }
              >
                {away.score}
              </span>
            </div>
          ) : (
            <span className="text-xs font-extrabold tracking-widest text-slate-500 uppercase">
              VS
            </span>
          )}
          {analytics.venue && (
            <span className="mt-1.5 hidden sm:inline-block max-w-[180px] truncate text-[10px] text-slate-500">
              {analytics.venue}
            </span>
          )}
        </div>

        {/* Away Team */}
        <div className="flex flex-col items-center text-center min-w-0">
          <TeamAvatar team={away} size={compact ? 40 : 48} />
          <p className="mt-2 truncate max-w-full text-xs sm:text-sm font-bold text-white">
            {away.name}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            {away.record && (
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {away.record}
              </span>
            )}
            {isEnded && away.winner === true && (
              <span className="rounded bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.2 text-[10px] font-bold text-emerald-400">
                WIN
              </span>
            )}
            {isEnded && away.winner === false && (
              <span className="rounded bg-rose-500/10 border border-rose-500/25 px-1.5 py-0.2 text-[10px] font-bold text-rose-400/85">
                LOSS
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Period-by-Period Line Score */}
      {hasLineScores && (
        <div>
          <h3 className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Period Breakdown
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#071024]/70">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.07] text-[10px] font-semibold text-slate-400 uppercase">
                  <th className="py-2 pl-3 pr-2">Team</th>
                  {analytics.periods.map((p) => (
                    <th key={p} className="px-2 py-2 text-center">
                      {p}
                    </th>
                  ))}
                  <th className="py-2 pl-2 pr-3 text-right text-slate-200">T</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {[home, away].map((team) => (
                  <tr key={team.abbr} className="hover:bg-white/[0.02]">
                    <td className="py-2 pl-3 pr-2 font-bold text-white">
                      <div className="flex items-center gap-2">
                        <span>{team.abbr}</span>
                        {isEnded && team.winner === true && (
                          <span className="size-1.5 rounded-full bg-emerald-400" />
                        )}
                      </div>
                    </td>
                    {analytics.periods.map((_, idx) => (
                      <td
                        key={idx}
                        className="px-2 py-2 text-center text-slate-300"
                      >
                        {team.lineScores[idx] ?? "-"}
                      </td>
                    ))}
                    <td
                      className={`py-2 pl-2 pr-3 text-right font-extrabold ${
                        isEnded && team.winner === true
                          ? "text-emerald-400"
                          : "text-white"
                      }`}
                    >
                      {team.score ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Win Probability / Predictor Bar */}
      {analytics.winProbability && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold tracking-wider text-slate-400 uppercase">
              {analytics.winProbability.source === "predictor"
                ? "Matchup Predictor"
                : analytics.winProbability.source === "live"
                  ? "Live Win Probability"
                  : "Final Outcome"}
            </span>
            <span className="text-[10px] text-slate-500">ESPN Analytics</span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold tabular-nums">
            <span className="text-[#7BA8FF]">
              {home.abbr} {analytics.winProbability.homePct}%
            </span>
            <span className="text-emerald-400">
              {analytics.winProbability.awayPct}% {away.abbr}
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full bg-gradient-to-r from-[#2F6BFF] to-[#5B94FF] transition-all duration-500"
              style={{ width: `${analytics.winProbability.homePct}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${analytics.winProbability.awayPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Head-to-Head Team Stats */}
      {analytics.teamStats.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Team Stats Comparison
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase">
              <span className="text-[#7BA8FF]">{home.abbr}</span>
              <span className="text-slate-600">vs</span>
              <span className="text-emerald-400">{away.abbr}</span>
            </div>
          </div>
          <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#071024]/70 p-3.5">
            {analytics.teamStats.map((stat) => (
              <StatComparisonRow key={stat.key} stat={stat} />
            ))}
          </div>
        </div>
      ) : (
        !isEnded && (
          <div className="rounded-xl border border-white/[0.07] bg-[#071024]/60 px-4 py-3 text-center text-xs text-slate-400">
            Live box-score stats unlock once the match tips off.
          </div>
        )
      )}

      {/* Top Player Leaders */}
      {analytics.leaders.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Top Performers
          </h3>
          <div
            className={`grid gap-2.5 ${
              compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            {analytics.leaders.map((cat) => (
              <div
                key={cat.category}
                className="rounded-xl border border-white/[0.07] bg-[#071024]/70 p-3"
              >
                <p className="mb-2 text-[10px] font-bold tracking-wider text-[#7BA8FF] uppercase">
                  {cat.category}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { teamAbbr: home.abbr, leader: cat.homeLeader },
                    { teamAbbr: away.abbr, leader: cat.awayLeader },
                  ].map(({ teamAbbr, leader }) => (
                    <div
                      key={teamAbbr}
                      className="flex items-center gap-2 min-w-0"
                    >
                      {leader ? (
                        <>
                          <PlayerAvatar leader={leader} />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {leader.shortName}
                            </p>
                            <p className="truncate text-[11px] font-bold text-emerald-400 tabular-nums">
                              {leader.displayValue}
                            </p>
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
