"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Hls from "hls.js";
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
import { BackIcon, PlayIcon, RefreshIcon, TrophyIcon } from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import { SportsCardBackdrop, TeamCircleLogo } from "./SportsMatchCardVisuals";

const SPORTS_PAGE_SIZE = 5;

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

function SportsStreamModal({
  match,
  onClose,
}: {
  match: SportplusFixture;
  onClose: () => void;
}) {
  const { t } = useMobileLang();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streams, setStreams] = useState<SportplusEmbedStream[]>(
    match.embed_streams ?? []
  );
  const [loadingStreams, setLoadingStreams] = useState(
    (match.embed_streams?.length ?? 0) === 0
  );
  const [activeIdx, setActiveIdx] = useState(0);
  const [showServers, setShowServers] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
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
        setStreams(list);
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

  useEffect(() => {
    if (!isHls || !currentStream?.url || !videoRef.current) return;
    const video = videoRef.current;
    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(currentStream.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = currentStream.url;
      video.play().catch(() => {});
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [isHls, currentStream?.url, reloadNonce]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#05091E]"
      role="dialog"
      aria-modal="true"
      aria-label={match.name}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#192655] bg-[#070E2E] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={onClose}
          className="apk-icon-btn flex h-11 items-center gap-1.5 rounded-[12px] px-3 text-sm font-bold cursor-pointer"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t("back")}</span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-extrabold text-white">
            {match.home?.name} vs {match.away?.name}
          </p>
          <p className="truncate text-[11px] font-medium text-[#8E9FC9]">
            {match.tournament_name || match.sport_name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          aria-label={t("reloadPlayer")}
          className="apk-icon-btn flex h-11 w-11 items-center justify-center rounded-[12px] cursor-pointer"
        >
          <RefreshIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Player Area */}
      <div className="relative aspect-video w-full bg-black">
        {loadingStreams ? (
          <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-[#9EB0DC]">
            {t("loading")}
          </div>
        ) : !currentStream ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
            <TrophyIcon className="h-8 w-8 text-[#4B82FF]" />
            <p className="text-sm font-bold text-white">{t("noMatches")}</p>
          </div>
        ) : isHls ? (
          <video
            key={`${currentStream.url}-${reloadNonce}`}
            ref={videoRef}
            controls
            playsInline
            autoPlay
            className="h-full w-full bg-black"
          />
        ) : (
          <iframe
            key={`${currentStream.url}-${reloadNonce}`}
            src={currentStream.url}
            title={match.name}
            allowFullScreen
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0"
          />
        )}
      </div>

      {/* Stream Switcher */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="rounded-[22px] border border-white/[0.12] bg-[#0B122C]/92 p-2 shadow-[0_12px_32px_rgba(2,6,22,0.55)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowServers((v) => !v)}
              aria-expanded={showServers}
              aria-label={`Server: ${currentStream?.label || `Stream ${activeIdx + 1}`}`}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-[15px] px-2.5 py-1.5 text-left transition-colors active:bg-white/[0.04] cursor-pointer"
            >
              {loadingStreams ? (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B724]/15">
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F5B724] border-t-transparent"
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#19CC88]/18"
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-[#19CC88]" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-[11.5px] font-semibold leading-tight text-[#8E9FC9]">
                    Server
                  </p>
                  {match.is_live && (
                    <span className="rounded-full border border-red-400/40 bg-red-500/20 px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-red-300">
                      {t("live")}
                    </span>
                  )}
                </div>
                <p className="truncate font-[family-name:var(--font-poppins)] text-[16px] font-extrabold leading-tight tracking-[-0.01em] text-white">
                  {currentStream
                    ? `${currentStream.label || `Stream ${activeIdx + 1}`}${currentStream.quality ? ` · ${currentStream.quality}` : ""}`
                    : loadingStreams
                      ? t("loading")
                      : t("noMatches")}
                </p>
              </div>

              {!showServers && (
                <span className="shrink-0 rounded-full border border-[#4B82FF]/35 bg-[#15255C]/75 px-2.5 py-1 text-[10.5px] font-bold tracking-tight text-[#A9C4FF]">
                  Click here
                </span>
              )}

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`h-5 w-5 shrink-0 text-[#9DB0DB] transition-transform duration-200 ${
                  showServers ? "rotate-180" : ""
                }`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              aria-label={t("reloadPlayer")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/[0.14] bg-[#131C3A] text-[#E6EEFF] active:bg-[#1B2852] transition-all active:scale-95 cursor-pointer"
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
                    return (
                      <button
                        key={`${st.url}-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveIdx(idx);
                          setShowServers(false);
                        }}
                        aria-pressed={active}
                        className={`flex min-h-[38px] items-center justify-center rounded-[11px] border px-2.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[#4B82FF] bg-[#172B66] text-white"
                            : "border-white/[0.12] bg-[#151E3E] text-[#E6EEFF] active:bg-[#1E2B57]"
                        }`}
                      >
                        <span className="truncate">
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
  const [liveOnly, setLiveOnly] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeMatch, setActiveMatch] = useState<SportplusFixture | null>(null);
  const openedParamRef = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const [sb, m] = await Promise.all([
        fetchSportplusSidebarClient("en"),
        fetchSportplusMatchesClient({ lang: "en" }),
      ]);
      const items = Array.isArray(m?.items) ? m.items : [];
      setSidebar(sortSports(sb));
      setMatches(items);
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

  const filteredMatches = useMemo(() => {
    return matches
      .filter((m) => {
        if (liveOnly && !m.is_live) return false;
        if (
          selectedSportId !== "all" &&
          String(m.sport_id) !== selectedSportId
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
        return (a.start || "").localeCompare(b.start || "");
      });
  }, [liveOnly, matches, selectedSportId]);

  const totalPages = Math.max(1, Math.ceil(filteredMatches.length / SPORTS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedMatches = useMemo(() => {
    const start = (safePage - 1) * SPORTS_PAGE_SIZE;
    return filteredMatches.slice(start, start + SPORTS_PAGE_SIZE);
  }, [filteredMatches, safePage]);

  const handlePageChange = (nextPage: number, scrollTop = false) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const liveTotal = useMemo(
    () => matches.filter((m) => m.is_live).length,
    [matches]
  );

  return (
    <MobileShell showCategoryTabs activeTopTab="sports" activeBottomTab="none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h1 className="font-[family-name:var(--font-poppins)] text-[24px] font-extrabold leading-none tracking-[-0.02em] text-white">
            {t("sports")}
          </h1>
          {liveTotal > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#4A1221]/85 px-2.5 py-1 text-[11px] font-extrabold leading-none text-[#FF9EA8]">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
              {liveTotal} {t("live")}
            </span>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={liveOnly}
          onClick={() => {
            setLiveOnly((v) => !v);
            setPage(1);
          }}
          className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.15] bg-[#101833]/90 py-1.5 pl-3.5 pr-1.5 transition-colors cursor-pointer"
        >
          <span className="text-[12.5px] font-bold text-white whitespace-nowrap">
            {t("liveOnly")}
          </span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors ${
              liveOnly
                ? "bg-[#3B71FF]"
                : "bg-[#24315A]"
            }`}
          >
            <span
              className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${
                liveOnly ? "translate-x-[20px]" : "translate-x-[3px]"
              }`}
            />
          </span>
        </button>
      </div>

      {/* Sport Filter Strip */}
      <div className="apk-no-scrollbar -mx-4 mt-3.5 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedSportId("all");
            setPage(1);
          }}
          aria-pressed={selectedSportId === "all"}
          className={`min-h-[40px] shrink-0 rounded-[14px] border px-4 text-[13px] font-bold transition-all cursor-pointer ${
            selectedSportId === "all"
              ? "border-[#7EA9FF]/45 bg-gradient-to-b from-[#558BFF] to-[#3264FA] text-white"
              : "border-white/[0.12] bg-[#111936]/90 text-[#D0DCF8] active:bg-[#1A264F]"
          }`}
        >
          {t("allSports")}
        </button>

        {sidebar.map((sport) => {
          const sid = String(sport.id);
          const active = selectedSportId === sid;
          return (
            <button
              key={sid}
              type="button"
              onClick={() => {
                setSelectedSportId(sid);
                setPage(1);
              }}
              aria-pressed={active}
              className={`min-h-[40px] shrink-0 rounded-[14px] border px-4 text-[13px] font-bold transition-all cursor-pointer ${
                active
                  ? "border-[#7EA9FF]/45 bg-gradient-to-b from-[#558BFF] to-[#3264FA] text-white"
                  : "border-white/[0.12] bg-[#111936]/90 text-[#D0DCF8] active:bg-[#1A264F]"
              }`}
            >
              {sport.name}
            </button>
          );
        })}
      </div>

      {/* Top Pagination */}
      {!loading && filteredMatches.length > SPORTS_PAGE_SIZE && (
        <div className="mt-3.5">
          <MobilePagination
            page={safePage}
            totalPages={totalPages}
            hasMore={safePage < totalPages}
            totalCountLabel={`${filteredMatches.length.toLocaleString()} matches`}
            onPageChange={(nextPage) => handlePageChange(nextPage, false)}
          />
        </div>
      )}

      {/* Matches List */}
      {loading ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="apk-card h-32 rounded-[18px] animate-pulse"
            />
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="apk-card mt-6 rounded-[20px] p-8 text-center">
          <TrophyIcon className="mx-auto h-8 w-8 text-[#4B82FF]" />
          <p className="mt-3 text-sm font-bold text-white">{t("noMatches")}</p>
        </div>
      ) : (
        <>
        <div className="mt-3.5 space-y-3.5">
          {pagedMatches.map((match) => {
            const homeName = match.home?.name?.trim() || "";
            const awayName = match.away?.name?.trim() || "";
            const matchTitle =
              match.name?.trim() ||
              (homeName && awayName ? `${homeName} vs ${awayName}` : homeName || awayName || "Match");
            const subLabel =
              homeName && homeName.toLowerCase() === matchTitle.toLowerCase()
                ? awayName || "Live Feed"
                : awayName && matchTitle.toLowerCase().includes(homeName.toLowerCase()) && matchTitle.toLowerCase().includes(awayName.toLowerCase())
                  ? match.sport_name || "Live Feed"
                  : awayName || homeName || "Live Feed";
            const hasScores =
              match.is_live && match.home_score !== null && match.away_score !== null;

            return (
              <article
                key={match.id}
                className="relative flex flex-col justify-between overflow-hidden rounded-[22px] border border-white/[0.12] p-4 shadow-[0_12px_30px_rgba(0,0,0,0.5)]"
              >
                <SportsCardBackdrop match={match} />

                {/* Top row: Tournament/Sport pill + LIVE/Time pill */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex max-w-[70%] items-center rounded-full border border-white/[0.16] bg-white/[0.08] px-3 py-1 text-[11.5px] font-bold leading-none text-[#EEF3FF]">
                    <span className="truncate">
                      {match.tournament_name || match.sport_name || "Match"}
                    </span>
                  </span>

                  {match.is_live ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-gradient-to-b from-[#FF4655] to-[#E11D37] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      {t("live")}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-[10px] border border-white/[0.14] bg-[#0B1434]/85 px-2.5 py-1 text-[11px] font-semibold text-[#D2E0FF]">
                      {formatStartTime(match.start)}
                    </span>
                  )}
                </div>

                {/* Match Title */}
                <h2 className="relative z-10 mt-3 line-clamp-2 font-[family-name:var(--font-poppins)] text-[17px] font-extrabold leading-[1.25] tracking-[-0.01em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  {matchTitle}
                </h2>

                {/* Overlapping Team Circles + Secondary Label (+ Live Score if present) */}
                <div className="relative z-10 mt-3 flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex shrink-0 items-center -space-x-2">
                      <TeamCircleLogo
                        team={match.home}
                        fallbackColor={match.home_color}
                        size="md"
                      />
                      <TeamCircleLogo
                        team={match.away}
                        fallbackColor={match.away_color}
                        size="md"
                      />
                    </div>
                    <span className="truncate text-[13px] font-medium text-[#D6E1FA] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                      {subLabel}
                    </span>
                  </div>

                  {hasScores && (
                    <span className="shrink-0 rounded-lg border border-white/15 bg-black/45 px-2.5 py-0.5 text-[13px] font-extrabold text-[#19CC88] tabular-nums">
                      {match.home_score} - {match.away_score}
                    </span>
                  )}
                </div>

                {/* Watch Live CTA */}
                {match.is_live && (
                  <button
                    type="button"
                    onClick={() => setActiveMatch(match)}
                    className="apk-watch-cta relative z-10 mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[15px] text-[14.5px] font-extrabold active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    <PlayIcon className="h-3.5 w-3.5" />
                    <span>{t("watchLive")}</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>

        {/* Bottom Pagination */}
        {filteredMatches.length > SPORTS_PAGE_SIZE && (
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
        </>
      )}

      {activeMatch && (
        <SportsStreamModal
          match={activeMatch}
          onClose={() => setActiveMatch(null)}
        />
      )}
    </MobileShell>
  );
}
