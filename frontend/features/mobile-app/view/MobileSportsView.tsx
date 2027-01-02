"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  EmbedIframePlayer,
  HlsVideoPlayer,
} from "@/components/sports/SportsPlayerModal";
import EmbedServerHint from "@/components/EmbedServerHint";
import ResolutionBadge from "@/components/ResolutionBadge";
import { extractYearFromDate, resolveSportsResolution } from "@/lib/mediaQuality";
import { useSportsStreamFailover } from "@/components/sports/useSportsStreamFailover";
import {
  formatLiveMinute as formatSportsLiveMinute,
  sortSportsStreams,
} from "@/components/sports/sportsUtils";
import { pushUrlHistory, useModalBackHistory } from "@/lib/historyNavigation";
import { useLowEndMode } from "@/lib/lowEndMode";
import {
  fetchSportplusMatchDetailClient,
  fetchSportplusMatchesClient,
  fetchSportplusSidebarClient,
  type SportplusEmbedStream,
  type SportplusFixture,
  type SportplusSidebarSport,
} from "@/lib/sportplus";
import { useMobileLang } from "../model/mobileI18n";
import {
  BackIcon,
  ClockIcon,
  GridIcon,
  MenuIcon,
  PlayIcon,
  RefreshIcon,
  TrophyIcon,
} from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import {
  getTeamInitials,
  resolveTeamHex,
  SportsCardBackdrop,
  TeamCircleLogo,
} from "./SportsMatchCardVisuals";

const SPORTS_PAGE_SIZE = 7;

type SportsTab = "live" | "upcoming" | "all";
type SportsViewMode = "grid" | "list";

function SportCategoryIcon({ name, className }: { name: string; className?: string }) {
  const n = name.trim().toLowerCase();
  if (n.includes("basketball") || n.includes("nba")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3v18M5.6 5.6a12 12 0 0 1 0 12.8M18.4 5.6a12 12 0 0 0 0 12.8" />
      </svg>
    );
  }
  if (n.includes("american") || n.includes("nfl") || n.includes("rugby")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-35 12 12)" />
        <path d="M9 15 15 9M10.5 10.5l3 3M8.5 12.5l3 3" />
      </svg>
    );
  }
  if (n.includes("football") || n.includes("soccer")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="9" />
        <polygon points="12 7.5 16 10.4 14.5 15 9.5 15 8 10.4" />
        <path d="M12 3v4.5M16 10.4l4.5-1.4M14.5 15l2.8 4.2M9.5 15l-2.8 4.2M8 10.4 3.5 9" />
      </svg>
    );
  }
  if (n.includes("cricket")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="m14.5 4.5 5 5-8.5 8.5-5-5 8.5-8.5Z" />
        <path d="m6 18-2.5 2.5" />
        <circle cx="17.5" cy="17.5" r="2" />
      </svg>
    );
  }
  if (n.includes("tennis") || n.includes("baseball")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="9" />
        <path d="M6.5 4.8a8.5 8.5 0 0 1 0 14.4M17.5 4.8a8.5 8.5 0 0 0 0 14.4" />
      </svg>
    );
  }
  return <TrophyIcon className={className} />;
}

function formatLiveMinute(match: SportplusFixture): string {
  return formatSportsLiveMinute(match, "NOW");
}

function formatCompactTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

const SPORT_PRIORITY: Record<string, number> = {
  basketball: 1,
  football: 2,
  "american football": 3,
  hockey: 4,
  fight: 5,
  baseball: 6,
  tennis: 7,
  "motor sports": 8,
  cricket: 9,
};

function sortSports(list: SportplusSidebarSport[]): SportplusSidebarSport[] {
  return [...list].sort((a, b) => {
    const pa = SPORT_PRIORITY[a.name.trim().toLowerCase()] ?? 50;
    const pb = SPORT_PRIORITY[b.name.trim().toLowerCase()] ?? 50;
    if (pa !== pb) return pa - pb;
    const totA = (a.cs?.live ?? 0) + (a.cs?.not_started ?? 0);
    const totB = (b.cs?.live ?? 0) + (b.cs?.not_started ?? 0);
    return totB - totA || a.name.localeCompare(b.name);
  });
}

function formatStartTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getTeamCode(team?: SportplusFixture["home"]): string {
  const code = team?.code?.trim();
  if (code && code.length <= 5) return code.toUpperCase();
  return getTeamInitials(team?.name || "");
}

function SportsStreamModal({
  match,
  allMatches,
  onSelectMatch,
  onClose,
}: {
  match: SportplusFixture;
  allMatches: SportplusFixture[];
  onSelectMatch: (next: SportplusFixture) => void;
  onClose: () => void;
}) {
  const { t } = useMobileLang();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const serverPickerRef = useRef<HTMLDivElement | null>(null);
  const [streams, setStreams] = useState<SportplusEmbedStream[]>(() =>
    sortSportsStreams(match.embed_streams)
  );
  const [loadingStreams, setLoadingStreams] = useState(
    (match.embed_streams?.length ?? 0) === 0
  );
  const [showServers, setShowServers] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const {
    activeIndex: activeIdx,
    failedIndices,
    notice: failoverNotice,
    reloadNonce,
    allFailed,
    reportFailure,
    selectMirror: setActiveIdx,
    reloadCurrent,
    retryAll,
  } = useSportsStreamFailover(streams, String(match.id), isPlaying);

  const failedSet = useMemo(() => new Set(failedIndices), [failedIndices]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });

    let active = true;
    fetchSportplusMatchDetailClient({
      id: match.id,
      sportId: match.sport_id,
      tournamentId: match.tournament_id,
      lang: "en",
    })
      .then((detail) => {
        if (!active) return;
        const list = detail?.embed_streams?.length
          ? detail.embed_streams
          : match.embed_streams ?? [];
        setStreams(sortSportsStreams(list));
      })
      .finally(() => {
        if (active) setLoadingStreams(false);
      });
    return () => {
      active = false;
    };
  }, [match]);

  const currentStream = streams[activeIdx] ?? null;
  const isHls = Boolean(
    currentStream &&
      (currentStream.is_hls || /\.m3u8(\?|$)/i.test(currentStream.url))
  );

  const relatedMatches = useMemo(() => {
    return allMatches
      .filter((m) => m.id !== match.id)
      .sort((a, b) => {
        const aSameSport = String(a.sport_id) === String(match.sport_id) ? 1 : 0;
        const bSameSport = String(b.sport_id) === String(match.sport_id) ? 1 : 0;
        if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
        if (aSameSport !== bSameSport) return bSameSport - aSameSport;
        return (a.start || "").localeCompare(b.start || "");
      })
      .slice(0, 10);
  }, [allMatches, match.id, match.sport_id]);

  const homeName = match.home?.name?.trim() || "";
  const awayName = match.away?.name?.trim() || "";
  const matchTitle =
    homeName && awayName
      ? `${homeName} vs ${awayName}`
      : match.name?.trim() || homeName || awayName || "Live Match";
  const leagueLabel =
    match.tournament_name?.trim() || match.sport_name?.trim() || t("sports");

  return (
    <div
      ref={scrollRef}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#05091E]"
      role="dialog"
      aria-modal="true"
      aria-label={matchTitle}
    >
      {/* Match-specific Hero Background Image */}
      <div className="pointer-events-none relative">
        <div className="absolute inset-x-0 top-0 h-[300px] overflow-hidden">
          <SportsCardBackdrop match={match} variant="hero" />
        </div>
      </div>

      <div className="relative z-10 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Back Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("back")}
          className="apk-glass-icon-btn flex h-11 w-11 items-center justify-center rounded-[var(--apk-radius-sm)] backdrop-blur-md transition-transform active:scale-95 cursor-pointer"
        >
          <BackIcon className="h-5 w-5" />
        </button>

        {/* Match Title & Live / League Badges */}
        <div className="mt-5">
          <h1 className="font-[family-name:var(--font-poppins)] text-[25px] font-extrabold leading-[1.18] tracking-[-0.02em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
            {matchTitle}
          </h1>
          <div className="mt-3 flex items-center gap-2.5">
            {match.is_live ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
                {t("live")}
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center rounded-[6px] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#121D42] px-2.5 py-1 text-[11px] font-extrabold uppercase leading-none tracking-[0.04em] text-[#B8C7EA]">
                {t("upcoming")}
              </span>
            )}
            <span className="truncate text-[14px] font-bold text-[#9BAAD0]">
              {leagueLabel}
            </span>
          </div>
        </div>

        {/* Rounded Player / Preview Box */}
        <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-black shadow-[0_14px_36px_rgba(0,0,0,0.65)]">
          {!isPlaying ? (
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              aria-label={`${t("watchLive")} ${matchTitle}`}
              className="group flex h-full w-full items-center justify-center bg-black cursor-pointer"
            >
              <span className="flex h-[74px] w-[74px] items-center justify-center rounded-full bg-[#3568FF]/22 transition-transform duration-150 group-active:scale-95">
                <span className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#3568FF] text-white shadow-[0_6px_24px_rgba(53,104,255,0.55)]">
                  <PlayIcon className="ml-0.5 h-6 w-6" />
                </span>
              </span>
            </button>
          ) : loadingStreams ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 text-sm font-semibold text-[#9EB0DC]">
              <span
                aria-hidden="true"
                className="h-7 w-7 animate-spin rounded-full border-2 border-[#3568FF] border-t-transparent"
              />
              <span>{t("loading")}</span>
            </div>
          ) : !currentStream ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
              <TrophyIcon className="h-8 w-8 text-[#4B82FF]" />
              <p className="text-sm font-bold text-white">{t("noMatches")}</p>
            </div>
          ) : allFailed ? (
            <div
              role="alert"
              className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#08132b] px-5 text-center"
            >
              <p className="text-sm font-bold text-white">
                All Mirrors Unavailable
              </p>
              <p className="max-w-xs text-xs text-[#9EB0DC]">
                Stream sources timed out or are offline.
              </p>
              <button
                type="button"
                onClick={retryAll}
                className="mt-1 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Retry All
              </button>
            </div>
          ) : isHls ? (
            <HlsVideoPlayer
              key={`${currentStream.url}-${reloadNonce}`}
              src={currentStream.url}
              title={matchTitle}
              onRetry={reloadCurrent}
              onFailure={(reason) => reportFailure(activeIdx, reason)}
            >
              <EmbedServerHint
                servers={streams.map(
                  (s, idx) => s.label || `Stream ${idx + 1}`
                )}
                selectedServer={activeIdx}
                deadServerIndices={failedIndices}
                onSelectServer={(idx) => {
                  setActiveIdx(idx);
                  setIsPlaying(true);
                }}
                onReload={reloadCurrent}
                embedKey={`${currentStream.url}-${reloadNonce}`}
                onSeeAll={() => {
                  setShowServers(true);
                  window.requestAnimationFrame(() => {
                    serverPickerRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "nearest",
                    });
                  });
                }}
              />
            </HlsVideoPlayer>
          ) : (
            <EmbedIframePlayer
              key={`${currentStream.url}-${reloadNonce}`}
              src={currentStream.url}
              title={matchTitle}
              onFailure={(reason) => reportFailure(activeIdx, reason)}
            >
              <EmbedServerHint
                servers={streams.map(
                  (s, idx) => s.label || `Stream ${idx + 1}`
                )}
                selectedServer={activeIdx}
                deadServerIndices={failedIndices}
                onSelectServer={(idx) => {
                  setActiveIdx(idx);
                  setIsPlaying(true);
                }}
                onReload={reloadCurrent}
                embedKey={`${currentStream.url}-${reloadNonce}`}
                onSeeAll={() => {
                  setShowServers(true);
                  window.requestAnimationFrame(() => {
                    serverPickerRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "nearest",
                    });
                  });
                }}
              />
            </EmbedIframePlayer>
          )}
        </div>

        {failoverNotice && isPlaying && !allFailed && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2.5 flex items-center gap-2 rounded-[var(--apk-radius-sm)] border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
            <span className="truncate">{failoverNotice}</span>
          </div>
        )}

        {/* Server Selector Card */}
        <div
          ref={serverPickerRef}
          className="mt-4 rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0B122B]/95 p-2.5 shadow-[0_12px_32px_rgba(2,6,22,0.5)]"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowServers((v) => !v)}
              aria-expanded={showServers}
              aria-label={`Server: ${currentStream?.label || `Stream ${activeIdx + 1}`}`}
              className="flex min-w-0 flex-1 items-center gap-3.5 rounded-[var(--apk-radius-sm)] px-2 py-1 text-left transition-colors active:bg-white/[0.04] cursor-pointer"
            >
              {loadingStreams ? (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/15">
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F5B724] border-t-transparent"
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#19CC88]/16"
                >
                  <span className="h-3 w-3 rounded-full bg-[#19CC88]" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium leading-tight text-[#8E9FC9]">
                  Server
                </p>
                <p className="mt-0.5 truncate font-[family-name:var(--font-poppins)] text-[16px] font-extrabold leading-tight tracking-[-0.01em] text-white">
                  {currentStream
                    ? `${currentStream.label || `Stream ${activeIdx + 1}`}${currentStream.quality ? ` · ${currentStream.quality}` : ""}`
                    : loadingStreams
                      ? t("loading")
                      : t("noMatches")}
                </p>
              </div>

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`h-5 w-5 shrink-0 text-[#C6D4F4] transition-transform duration-200 ${
                  showServers ? "rotate-180" : ""
                }`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(true);
                reloadCurrent();
              }}
              aria-label={t("reloadPlayer")}
              className="apk-icon-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] transition-all active:scale-95 cursor-pointer"
            >
              <RefreshIcon className="h-[19px] w-[19px]" />
            </button>
          </div>

          {showServers && (
            <div className="mt-2 border-t border-white/[0.08] px-1.5 pt-2.5 pb-1">
              {streams.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {streams.map((st, idx) => {
                    const active = idx === activeIdx;
                    const failed = failedSet.has(idx);
                    return (
                      <button
                        key={`${st.url}-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveIdx(idx);
                          setIsPlaying(true);
                          setShowServers(false);
                        }}
                        aria-pressed={active}
                        className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--apk-radius-xs)] border-[1.7px] px-2.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-transparent bg-[#3568FF] text-white"
                            : failed
                              ? "border-rose-500/25 bg-rose-950/25 text-slate-400"
                              : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:bg-[#1E2B57]"
                        }`}
                      >
                        <span className={`truncate ${failed && !active ? "line-through" : ""}`}>
                          {st.label || `Stream ${idx + 1}`}
                          {st.quality ? ` · ${st.quality}` : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#8D9EC8]">
                  {t("streamSwitchHint")}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Related Matches Carousel */}
        {relatedMatches.length > 0 && (
          <section className="mt-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-[family-name:var(--font-poppins)] text-[18px] font-extrabold tracking-[-0.01em] text-white">
                {t("relatedMatches")}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="apk-see-all-pill px-3.5 py-2 text-[12.5px] font-bold transition-opacity active:opacity-75 cursor-pointer"
              >
                {t("seeAll")}
              </button>
            </div>

            <div className="apk-no-scrollbar -mx-4 mt-3.5 flex gap-3 overflow-x-auto px-4 pb-2">
              {relatedMatches.map((rel) => {
                const relHome = rel.home?.name?.trim() || "";
                const relAway = rel.away?.name?.trim() || "";
                const relTitle =
                  relHome && relAway
                    ? `${relHome} vs ${relAway}`
                    : rel.name?.trim() || relHome || relAway || "Match";
                const homeCode = getTeamCode(rel.home);
                const awayCode = relAway ? getTeamCode(rel.away) : "";
                const homeHex = resolveTeamHex(rel.home, rel.home_color, rel.id);
                const awayHex = resolveTeamHex(
                  rel.away,
                  rel.away_color,
                  rel.id + 3
                );
                const sportLabel =
                  rel.sport_name?.trim() ||
                  rel.tournament_name?.trim() ||
                  t("sports");
                const relLeague =
                  rel.tournament_name?.trim() || rel.sport_name?.trim() || "";

                const cardInner = (
                  <>
                    <div
                      className="relative flex h-[112px] w-full flex-col justify-between overflow-hidden p-3"
                      style={{
                        background: `linear-gradient(108deg, ${homeHex} 0%, ${homeHex} 49.5%, ${awayHex} 50.5%, ${awayHex} 100%)`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(6,10,26,0.22) 0%, rgba(6,10,26,0.16) 55%, rgba(6,10,26,0.42) 100%)",
                        }}
                      />

                      <div className="relative z-10 flex items-center justify-between">
                        {rel.is_live ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f43f5e] px-2.5 py-1 text-[10.5px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
                            {t("live")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-[6px] bg-[#0B122C]/85 px-2 py-0.5 text-[10px] font-extrabold uppercase leading-none text-[#CBD8F5]">
                            {t("upcoming")}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center justify-center gap-2.5 text-center">
                        <span className="font-[family-name:var(--font-poppins)] text-[23px] font-black leading-none tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                          {homeCode}
                        </span>
                        {awayCode && (
                          <>
                            <span className="text-[12px] font-semibold text-white/85">
                              vs
                            </span>
                            <span className="font-[family-name:var(--font-poppins)] text-[23px] font-black leading-none tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                              {awayCode}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center">
                        <span className="inline-flex max-w-full truncate rounded-[6px] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1024]/82 px-2 py-0.5 text-[10.5px] font-bold text-white backdrop-blur-sm">
                          {sportLabel}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5">
                      <p className="line-clamp-2 min-h-[36px] font-[family-name:var(--font-poppins)] text-[14px] font-extrabold leading-[1.3] text-white">
                        {relTitle}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 min-w-0 text-[12px] font-medium text-[#8B9BC2]">
                        <ResolutionBadge quality={resolveSportsResolution(rel)} size="xs" />
                        {extractYearFromDate(rel.start) ? (
                          <span className="shrink-0 tabular-nums">
                            {extractYearFromDate(rel.start)}
                          </span>
                        ) : null}
                        {relLeague && (
                          <span className="truncate">
                            {extractYearFromDate(rel.start) ? "· " : ""}
                            {relLeague}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                );

                return rel.is_live ? (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectMatch(rel)}
                    aria-label={`${t("watchLive")} ${relTitle}`}
                    className="flex w-[238px] shrink-0 flex-col overflow-hidden rounded-[var(--apk-radius-lg)] bg-[#0B122B] text-left shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    {cardInner}
                  </button>
                ) : (
                  <div
                    key={rel.id}
                    className="flex w-[238px] shrink-0 flex-col overflow-hidden rounded-[var(--apk-radius-lg)] bg-[#0B122B] text-left opacity-80 shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
                  >
                    {cardInner}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default function MobileSportsView() {
  const { t } = useMobileLang();
  const { lowEndMode } = useLowEndMode();
  const searchParams = useSearchParams();
  const initialMatchParam = searchParams.get("match");

  const [sidebar, setSidebar] = useState<SportplusSidebarSport[]>([]);
  const [matches, setMatches] = useState<SportplusFixture[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<SportsTab>("live");
  const [viewMode, setViewMode] = useState<SportsViewMode>("grid");
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeMatch, setActiveMatch] = useState<SportplusFixture | null>(null);
  const openedParamRef = useRef(false);

  const closeActiveMatch = useCallback(() => {
    setActiveMatch(null);
  }, []);

  useModalBackHistory(Boolean(activeMatch), closeActiveMatch, "mobileSportsModal");

  const buildSportsHistoryUrl = useCallback(
    (nextSport: string, nextTab: SportsTab, nextPage: number) => {
      const params = new URLSearchParams();
      if (nextSport && nextSport !== "all") params.set("sport", nextSport);
      if (nextTab && nextTab !== "live") params.set("tab", nextTab);
      if (nextPage > 1) params.set("page", String(nextPage));
      const qs = params.toString();
      return qs ? `/mobile/sports?${qs}` : "/mobile/sports";
    },
    []
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const nextSport = params.get("sport") || "all";
      const rawTab = params.get("tab");
      const nextTab: SportsTab =
        rawTab === "live" || rawTab === "upcoming" || rawTab === "all"
          ? rawTab
          : "live";
      const rawPage = Number(params.get("page") || "1");
      const nextPage =
        Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

      setSelectedSportId(nextSport);
      setActiveTab(nextTab);
      setPage(nextPage);
    };

    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [sb, m] = await Promise.all([
        fetchSportplusSidebarClient("en"),
        fetchSportplusMatchesClient({ lang: "en" }),
      ]);
      const items = Array.isArray(m?.items) ? m.items : [];
      setSidebar(sortSports(sb));
      setMatches(items);
      if (items.length > 0 && !items.some((i) => i.is_live)) {
        setActiveTab((prev) => (prev === "live" ? "all" : prev));
      }
      if (initialMatchParam && !openedParamRef.current && items.length > 0) {
        const found = items.find((item) => String(item.id) === initialMatchParam);
        if (found && found.is_live) {
          openedParamRef.current = true;
          setActiveMatch(found);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [initialMatchParam]);

  useEffect(() => {
    void loadData();
    if (lowEndMode) return;
    const id = window.setInterval(() => {
      void loadData();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [loadData, lowEndMode]);

  const liveTotal = useMemo(
    () => matches.filter((m) => m.is_live).length,
    [matches]
  );

  const sportMatches = useMemo(() => {
    return matches.filter((m) => {
      if (
        selectedSportId !== "all" &&
        String(m.sport_id) !== selectedSportId
      ) {
        return false;
      }
      return true;
    });
  }, [matches, selectedSportId]);

  const tabCounts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    for (const m of sportMatches) {
      if (m.is_live) live += 1;
      else upcoming += 1;
    }
    return { live, upcoming, all: sportMatches.length };
  }, [sportMatches]);

  const filteredMatches = useMemo(() => {
    return sportMatches
      .filter((m) => {
        if (activeTab === "live") return m.is_live;
        if (activeTab === "upcoming") return !m.is_live;
        return true;
      })
      .sort((a, b) => {
        if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
        return (a.start || "").localeCompare(b.start || "");
      });
  }, [activeTab, sportMatches]);

  const handleSelectSport = (sid: string) => {
    if (sid === selectedSportId && page === 1) return;
    setSelectedSportId(sid);
    setPage(1);
    pushUrlHistory(buildSportsHistoryUrl(sid, activeTab, 1));
  };

  const totalPages = Math.max(1, Math.ceil(filteredMatches.length / SPORTS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedMatches = useMemo(() => {
    const start = (safePage - 1) * SPORTS_PAGE_SIZE;
    return filteredMatches.slice(start, start + SPORTS_PAGE_SIZE);
  }, [filteredMatches, safePage]);

  // Group current page matches by tournament/league
  const leagueGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        sportName: string;
        liveCount: number;
        items: SportplusFixture[];
      }
    >();
    for (const m of pagedMatches) {
      const leagueName = (m.tournament_name || m.sport_name || "Matches").trim();
      const sportName = (m.sport_name || leagueName).trim();
      const key = `${m.sport_id}:${leagueName}`;
      let grp = map.get(key);
      if (!grp) {
        grp = {
          key,
          name: leagueName,
          sportName,
          liveCount: 0,
          items: [],
        };
        map.set(key, grp);
      }
      grp.items.push(m);
      if (m.is_live) grp.liveCount += 1;
    }
    return Array.from(map.values());
  }, [pagedMatches]);

  const sportCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of matches) {
      if (activeTab === "live" && !m.is_live) continue;
      if (activeTab === "upcoming" && m.is_live) continue;
      const k = String(m.sport_id);
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [activeTab, matches]);

  const allTabTotal = useMemo(() => {
    if (activeTab === "live") return liveTotal;
    if (activeTab === "upcoming") return matches.length - liveTotal;
    return matches.length;
  }, [activeTab, liveTotal, matches.length]);

  const handlePageChange = (nextPage: number, scrollTop = false) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === page) return;
    setPage(clamped);
    pushUrlHistory(buildSportsHistoryUrl(selectedSportId, activeTab, clamped));
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const sectionHeading =
    activeTab === "live"
      ? t("liveMatches")
      : activeTab === "upcoming"
        ? t("upcomingMatches")
        : t("allMatches");

  return (
    <MobileShell showCategoryTabs activeTopTab="sports" activeBottomTab="none">
      {/* Sports Header: Icon Tile + Sports + Right Live Now Pill */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#101A3F] text-[#9BB4F6]">
            <TrophyIcon className="h-[19px] w-[19px]" />
          </span>
          <h1 className="font-[family-name:var(--font-poppins)] text-[24px] font-extrabold leading-none tracking-[-0.02em] text-white">
            {t("sports")}
          </h1>
        </div>

        <div
          role="group"
          aria-label="Layout view"
          className="inline-flex shrink-0 items-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            aria-label="Card view"
            className={`flex h-9 w-10 items-center justify-center rounded-[var(--apk-radius-xs)] transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-[#3568FF] text-white"
                : "text-[#8E9EC9] active:text-white"
            }`}
          >
            <GridIcon className="h-[17px] w-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            aria-label="List view"
            className={`flex h-9 w-10 items-center justify-center rounded-[var(--apk-radius-xs)] transition-colors cursor-pointer ${
              viewMode === "list"
                ? "bg-[#3568FF] text-white"
                : "text-[#8E9EC9] active:text-white"
            }`}
          >
            <MenuIcon className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>

      {/* Horizontal Sport Filter Chips */}
      <div className="apk-no-scrollbar -mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5">
        <button
          type="button"
          onClick={() => handleSelectSport("all")}
          aria-pressed={selectedSportId === "all"}
          className={`inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[var(--apk-radius-sm)] border-[1.7px] px-3.5 text-[13px] font-semibold transition-colors cursor-pointer ${
            selectedSportId === "all"
              ? "border-transparent bg-[#3568FF] text-white"
              : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:bg-[#131C3A]"
          }`}
        >
          <GridIcon className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t("all")}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
              selectedSportId === "all"
                ? "bg-white/20 text-white"
                : "bg-[#19223E] text-[#8F9FC6]"
            }`}
          >
            {allTabTotal}
          </span>
        </button>

        {sidebar.map((sport) => {
          const sid = String(sport.id);
          const active = selectedSportId === sid;
          const cnt =
            sportCounts.get(sid) ??
            (activeTab === "live"
              ? sport.cs?.live ?? 0
              : activeTab === "upcoming"
                ? sport.cs?.not_started ?? 0
                : (sport.cs?.live ?? 0) + (sport.cs?.not_started ?? 0));
          return (
            <button
              key={sid}
              type="button"
              onClick={() => handleSelectSport(sid)}
              aria-pressed={active}
              className={`inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[var(--apk-radius-sm)] border-[1.7px] px-3.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:bg-[#131C3A]"
              }`}
            >
              <SportCategoryIcon name={sport.name} className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{sport.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[#19223E] text-[#8F9FC6]"
                }`}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Segmented Status Bar: Live [N] | Upcoming N | All N */}
      <div
        role="tablist"
        aria-label="Match status"
        className="mt-3.5 grid grid-cols-3 items-center gap-1 rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1024] p-1"
      >
        {(
          [
            { id: "live", label: "Live", count: tabCounts.live },
            { id: "upcoming", label: t("upcoming"), count: tabCounts.upcoming },
            { id: "all", label: t("all"), count: tabCounts.all },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (tab.id === activeTab && page === 1) return;
                setActiveTab(tab.id);
                setPage(1);
                pushUrlHistory(buildSportsHistoryUrl(selectedSportId, tab.id, 1));
              }}
              className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent px-2 text-[13px] transition-colors cursor-pointer ${
                active
                  ? "bg-[#3568FF] font-bold text-white"
                  : "font-semibold text-[#8F9FC6] active:text-white"
              }`}
            >
              {tab.id === "live" && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D5E]" />
              )}
              <span className="truncate">{tab.label}</span>
              {tab.id === "live" && active ? (
                <span className="rounded-full border border-[#7E283E]/55 bg-[#3A1628] px-2 py-0.5 text-[11px] font-bold leading-none text-[#FF9EA8] tabular-nums">
                  {tab.count}
                </span>
              ) : active ? (
                <span className="rounded-full bg-[#243772] px-2 py-0.5 text-[11px] font-bold leading-none text-[#C6D8FF] tabular-nums">
                  {tab.count}
                </span>
              ) : (
                <span className="text-[12px] font-medium text-[#6C7BA3] tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Top Pagination */}
      {!loading && filteredMatches.length > SPORTS_PAGE_SIZE && (
        <div className="mt-4">
          <MobilePagination
            page={safePage}
            totalPages={totalPages}
            hasMore={safePage < totalPages}
            totalCountLabel={`${filteredMatches.length.toLocaleString()} matches`}
            onPageChange={(nextPage) => handlePageChange(nextPage, false)}
          />
        </div>
      )}

      {/* Section Heading */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <h2 className="font-[family-name:var(--font-poppins)] text-[17px] font-extrabold tracking-[-0.01em] text-white">
          {sectionHeading}
        </h2>
      </div>

      {/* Unified League Cards */}
      {loading ? (
        <div className="mt-3 space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="apk-card h-32 rounded-[var(--apk-radius-lg)] animate-pulse"
            />
          ))}
        </div>
      ) : leagueGroups.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#090F24] p-8 text-center">
          <TrophyIcon className="h-8 w-8 text-[#4B82FF]" />
          <p className="mt-3 text-sm font-bold text-white">{t("noMatches")}</p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {leagueGroups.map((group) => (
            <section
              key={group.key}
              className="overflow-hidden rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#090F24]"
            >
              <div className="flex items-center gap-3 border-b border-[var(--apk-outline-neutral)] px-3.5 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#131F4A] text-[#9BB7FF]">
                  <SportCategoryIcon
                    name={group.sportName}
                    className="h-[18px] w-[18px]"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-[family-name:var(--font-poppins)] text-[14px] font-bold leading-snug text-white">
                    {group.name}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] font-medium text-[#8B9BC2]">
                    <span className="truncate">{group.sportName}</span>
                    <span aria-hidden="true" className="text-[#4E5E88]">
                      •
                    </span>
                    {group.liveCount > 0 ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[#A4B4D8] tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D5E]" />
                        {group.liveCount} live
                      </span>
                    ) : (
                      <span className="shrink-0 tabular-nums">
                        {group.items.length}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {viewMode === "grid" ? (
                <div className="space-y-2.5 p-3">
                  {group.items.map((match) => {
                    const homeName = match.home?.name?.trim() || "";
                    const awayName = match.away?.name?.trim() || "";
                    const title =
                      match.name?.trim() ||
                      (homeName && awayName
                        ? `${homeName} vs ${awayName}`
                        : homeName || awayName || "Live Match");
                    const hasScores =
                      match.is_live &&
                      match.home_score !== null &&
                      match.away_score !== null;

                    const cardContent = (
                      <>
                        <SportsCardBackdrop match={match} />

                        <div className="relative z-10 flex items-center gap-2">
                          {match.is_live ? (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
                              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
                              {t("live")}
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center rounded-[6px] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0B122C]/80 px-2.5 py-1 text-[10.5px] font-extrabold uppercase leading-none text-[#B8C7EA]">
                              {t("upcoming")}
                            </span>
                          )}
                          <span className="truncate text-[12px] font-semibold text-[#CBD8F5]">
                            {match.tournament_name || match.sport_name || "Sports"}
                          </span>
                        </div>

                        <div className="relative z-10 mt-6 flex items-end justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-[family-name:var(--font-poppins)] text-[16px] font-extrabold leading-[1.2] text-white">
                              {title}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[#B8C7EA] tabular-nums">
                              <ResolutionBadge quality={resolveSportsResolution(match)} size="xs" />
                              {extractYearFromDate(match.start) ? (
                                <span className="shrink-0">
                                  {extractYearFromDate(match.start)}
                                </span>
                              ) : null}
                              {match.is_live ? (
                                <>
                                  <span className="text-[#19CC88]">
                                    {formatLiveMinute(match)}
                                  </span>
                                  {hasScores && (
                                    <span>
                                      {match.home_score} - {match.away_score}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[#CBD8F5]">
                                  {formatStartTime(match.start)}
                                </span>
                              )}
                            </div>
                          </div>

                          {match.is_live ? (
                            <span
                              aria-hidden="true"
                              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-white shadow-[0_6px_18px_rgba(53,104,255,0.45)]"
                            >
                              <PlayIcon className="ml-0.5 h-5 w-5" />
                            </span>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0B122C]/75 text-[#8E9FC9]"
                            >
                              <ClockIcon className="h-5 w-5" />
                            </span>
                          )}
                        </div>
                      </>
                    );

                    return match.is_live ? (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => setActiveMatch(match)}
                        aria-label={`${t("watchLive")} ${title}`}
                        className="relative flex w-full flex-col justify-between overflow-hidden rounded-[var(--apk-radius-lg)] p-4 text-left transition-transform active:scale-[0.99] cursor-pointer"
                      >
                        {cardContent}
                      </button>
                    ) : (
                      <div
                        key={match.id}
                        className="relative flex w-full flex-col justify-between overflow-hidden rounded-[var(--apk-radius-lg)] p-4 text-left"
                      >
                        {cardContent}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-[#162145]">
                  {group.items.map((match) => {
                    const homeName = match.home?.name?.trim() || match.name || "Home";
                    const awayName = match.away?.name?.trim() || "";
                    const hasScores =
                      match.is_live &&
                      match.home_score !== null &&
                      match.away_score !== null;

                    const rowContent = (
                      <>
                        {/* Left Live / Time Column */}
                        <div className="flex w-[54px] shrink-0 flex-col items-start justify-center border-r border-[#18244A] pr-2.5">
                          {match.is_live ? (
                            <>
                              <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#f43f5e] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-[0_3px_10px_rgba(244,63,94,0.4)]">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
                                Live
                              </span>
                              <span className="mt-1 text-[12px] font-semibold text-[#2AD696] tabular-nums">
                                {formatLiveMinute(match)}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-[11.5px] font-bold text-[#A2B3DA] tabular-nums">
                                {formatCompactTime(match.start)}
                              </span>
                              <span className="mt-0.5 text-[10px] font-medium text-[#6C7BA3]">
                                {formatStartTime(match.start).split(",")[0]}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Middle Team Rows */}
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <TeamCircleLogo
                                team={match.home}
                                fallbackColor={match.home_color}
                                size="xs"
                              />
                              <span className="truncate text-[13.5px] font-semibold text-white">
                                {homeName}
                              </span>
                            </div>
                            {hasScores && (
                              <span className="shrink-0 text-[14.5px] font-extrabold text-white tabular-nums">
                                {match.home_score}
                              </span>
                            )}
                          </div>

                          {awayName && (
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <TeamCircleLogo
                                  team={match.away}
                                  fallbackColor={match.away_color}
                                  size="xs"
                                />
                                <span className="truncate text-[13.5px] font-semibold text-white">
                                  {awayName}
                                </span>
                              </div>
                              {hasScores && (
                                <span className="shrink-0 text-[14.5px] font-extrabold text-white tabular-nums">
                                  {match.away_score}
                                </span>
                              )}
                            </div>
                          )}

                          {(resolveSportsResolution(match) || extractYearFromDate(match.start)) && (
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8B9BC2] tabular-nums">
                              <ResolutionBadge quality={resolveSportsResolution(match)} size="xs" />
                              {extractYearFromDate(match.start) ? (
                                <span>{extractYearFromDate(match.start)}</span>
                              ) : null}
                            </div>
                          )}
                        </div>

                        {/* Right Play / Clock Tile */}
                        {match.is_live ? (
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#131F49] text-[#84A8FF]"
                          >
                            <PlayIcon className="ml-0.5 h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-white/[0.03] text-[#647499]"
                          >
                            <ClockIcon className="h-4 w-4" />
                          </span>
                        )}
                      </>
                    );

                    return match.is_live ? (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => setActiveMatch(match)}
                        aria-label={`${t("watchLive")} ${match.name || homeName}`}
                        className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-white/[0.04] cursor-pointer"
                      >
                        {rowContent}
                      </button>
                    ) : (
                      <div
                        key={match.id}
                        className="flex items-center gap-3 px-3.5 py-3"
                      >
                        {rowContent}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Bottom Pagination */}
      {!loading && filteredMatches.length > SPORTS_PAGE_SIZE && (
        <div className="mt-5">
          <MobilePagination
            page={safePage}
            totalPages={totalPages}
            hasMore={safePage < totalPages}
            totalCountLabel={`${filteredMatches.length.toLocaleString()} matches`}
            onPageChange={(nextPage) => handlePageChange(nextPage, true)}
          />
        </div>
      )}

      {activeMatch && (
        <SportsStreamModal
          key={activeMatch.id}
          match={activeMatch}
          allMatches={matches}
          onSelectMatch={(nextMatch) => setActiveMatch(nextMatch)}
          onClose={() => setActiveMatch(null)}
        />
      )}
    </MobileShell>
  );
}
