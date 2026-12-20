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
import {
  BackIcon,
  ChevronDownIcon,
  ClockIcon,
  CloseIcon,
  GridIcon,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
  TrophyIcon,
} from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import { SportsCardBackdrop, TeamCircleLogo } from "./SportsMatchCardVisuals";

const SPORTS_PAGE_SIZE = 24;

type SportsTab = "live" | "upcoming" | "all";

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
  if (n.includes("tennis") || n.includes("baseball") || n.includes("cricket")) {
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
  if (typeof match.time_sec === "number" && match.time_sec > 0) {
    return `${Math.max(1, Math.floor(match.time_sec / 60))}'`;
  }
  const st = (match.status || "").trim();
  if (st && st.length <= 6 && !/^live$/i.test(st)) return st;
  return "NOW";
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
  const { lang, t } = useMobileLang();
  const { lowEndMode } = useLowEndMode();
  const searchParams = useSearchParams();
  const initialMatchParam = searchParams.get("match");

  const [sidebar, setSidebar] = useState<SportplusSidebarSport[]>([]);
  const [matches, setMatches] = useState<SportplusFixture[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<SportsTab>("live");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [collapsedLeagues, setCollapsedLeagues] = useState<Record<string, boolean>>({});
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
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (
        selectedSportId !== "all" &&
        String(m.sport_id) !== selectedSportId
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.name || ""} ${m.home?.name || ""} ${m.away?.name || ""} ${m.tournament_name || ""} ${m.sport_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, searchQuery, selectedSportId]);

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

  const featuredLive = useMemo(
    () => sportMatches.filter((m) => m.is_live).slice(0, 6),
    [sportMatches]
  );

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
    setPage(clamped);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <MobileShell showCategoryTabs activeTopTab="sports" activeBottomTab="none">
      {/* Sports Header: Icon Tile + Sports + Live Pill + Search Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#2E468A] bg-[#132258] text-white">
            <TrophyIcon className="h-5 w-5" />
          </span>
          <h1 className="font-[family-name:var(--font-poppins)] text-[23px] font-extrabold leading-none tracking-[-0.02em] text-white">
            {t("sports")}
          </h1>
          {liveTotal > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#4A1221]/85 px-2.5 py-1 text-[11px] font-extrabold leading-none text-[#FF9EA8] tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
              {liveTotal} {t("live")}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => {
              if (v) setSearchQuery("");
              return !v;
            });
          }}
          aria-label={t("search")}
          aria-expanded={searchOpen}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border transition-colors cursor-pointer ${
            searchOpen
              ? "border-[#4B82FF] bg-[#172B66] text-white"
              : "border-white/[0.12] bg-[#101836] text-[#DCE6FF] active:bg-[#192652]"
          }`}
        >
          {searchOpen ? (
            <CloseIcon className="h-[18px] w-[18px]" />
          ) : (
            <SearchIcon className="h-[18px] w-[18px]" />
          )}
        </button>
      </div>

      {/* Optional Inline Match / League Search */}
      {searchOpen && (
        <div className="mt-3">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={
              lang === "tl"
                ? "Maghanap ng laban o liga..."
                : "Search team or league..."
            }
            className="w-full rounded-[14px] border border-[#2C3F7A] bg-[#0B122C] px-3.5 py-2.5 text-[13.5px] font-medium text-white placeholder:text-[#7E8FB8] focus:border-[#4B82FF] focus:outline-none"
          />
        </div>
      )}

      {/* Tall Rounded Sport Category Tiles */}
      <div className="apk-no-scrollbar -mx-4 mt-4 flex items-stretch gap-2.5 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedSportId("all");
            setPage(1);
          }}
          aria-pressed={selectedSportId === "all"}
          className={`flex min-w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border px-3 py-3 transition-colors cursor-pointer ${
            selectedSportId === "all"
              ? "border-[#7EA9FF]/45 bg-gradient-to-b from-[#558BFF] to-[#3264FA] text-white"
              : "border-white/[0.12] bg-[#0B122C]/90 text-[#B8C7EA] active:bg-[#141E45]"
          }`}
        >
          <GridIcon className="h-5 w-5" />
          <span className="text-[12px] font-bold leading-tight whitespace-nowrap">
            {t("all")}
          </span>
          <span
            className={`text-[11px] font-semibold leading-none tabular-nums ${
              selectedSportId === "all" ? "text-white/85" : "text-[#7E8FB8]"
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
              onClick={() => {
                setSelectedSportId(sid);
                setPage(1);
              }}
              aria-pressed={active}
              className={`flex min-w-[82px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border px-3 py-3 transition-colors cursor-pointer ${
                active
                  ? "border-[#7EA9FF]/45 bg-gradient-to-b from-[#558BFF] to-[#3264FA] text-white"
                  : "border-white/[0.12] bg-[#0B122C]/90 text-[#B8C7EA] active:bg-[#141E45]"
              }`}
            >
              <SportCategoryIcon name={sport.name} className="h-5 w-5" />
              <span className="max-w-[78px] truncate text-[12px] font-bold leading-tight">
                {sport.name}
              </span>
              <span
                className={`text-[11px] font-semibold leading-none tabular-nums ${
                  active ? "text-white/85" : "text-[#7E8FB8]"
                }`}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Underline Tabs: Live [N] | Upcoming | All */}
      <div className="mt-4 flex items-center gap-5 border-b border-white/[0.08]">
        {(
          [
            { id: "live", label: t("live"), count: tabCounts.live },
            { id: "upcoming", label: t("upcoming"), count: tabCounts.upcoming },
            { id: "all", label: t("all"), count: tabCounts.all },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              aria-pressed={active}
              className={`relative flex items-center gap-1.5 pb-2.5 text-[14px] font-bold transition-colors cursor-pointer ${
                active ? "text-white" : "text-[#8E9FC9] active:text-white"
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === "live" && tab.count > 0 && (
                <span className="rounded-full border border-[#EF4444]/35 bg-[#4A1221]/80 px-2 py-0.5 text-[10.5px] font-extrabold leading-none text-[#FF9EA8] tabular-nums">
                  {tab.count}
                </span>
              )}
              {tab.id !== "live" && tab.count > 0 && (
                <span className="text-[11.5px] font-semibold text-[#7E8FB8] tabular-nums">
                  {tab.count}
                </span>
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-[3px] rounded-full bg-[#3568FF]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Featured Live Carousel */}
      {!loading && activeTab !== "upcoming" && featuredLive.length > 0 && (
        <div className="apk-no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {featuredLive.map((match) => {
            const homeName = match.home?.name?.trim() || "";
            const awayName = match.away?.name?.trim() || "";
            const title =
              match.name?.trim() ||
              (homeName && awayName ? `${homeName} vs ${awayName}` : homeName || awayName || "Live Match");
            const hasScores =
              match.home_score !== null && match.away_score !== null;

            return (
              <button
                key={`feat-${match.id}`}
                type="button"
                onClick={() => setActiveMatch(match)}
                className="relative flex w-[288px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-white/[0.12] p-4 text-left active:scale-[0.99] transition-transform cursor-pointer"
              >
                <SportsCardBackdrop match={match} />

                <div className="relative z-10 flex items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#4A1221]/85 px-2.5 py-1 text-[10.5px] font-extrabold uppercase leading-none text-[#FF9EA8]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                    {t("live")}
                  </span>
                  <span className="truncate text-[12px] font-semibold text-[#CBD8F5]">
                    {match.tournament_name || match.sport_name || "Sports"}
                  </span>
                </div>

                <div className="relative z-10 mt-6 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-[family-name:var(--font-poppins)] text-[16px] font-extrabold leading-[1.2] text-white">
                      {title}
                    </p>
                    <p className="mt-1.5 flex items-center gap-2 text-[12px] font-semibold text-[#B8C7EA] tabular-nums">
                      <span className="text-[#19CC88]">{formatLiveMinute(match)}</span>
                      {hasScores && (
                        <span>
                          {match.home_score} - {match.away_score}
                        </span>
                      )}
                    </p>
                  </div>

                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-white">
                    <PlayIcon className="ml-0.5 h-5 w-5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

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

      {/* Grouped League Match Cards */}
      {loading ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="apk-card h-28 rounded-[20px] animate-pulse"
            />
          ))}
        </div>
      ) : leagueGroups.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-[24px] border border-[#243468]/75 bg-[#09102A]/88 p-8 text-center">
          <TrophyIcon className="h-8 w-8 text-[#4B82FF]" />
          <p className="mt-3 text-sm font-bold text-white">{t("noMatches")}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {leagueGroups.map((group) => {
            const collapsed = Boolean(collapsedLeagues[group.key]);
            return (
              <section key={group.key}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedLeagues((prev) => ({
                      ...prev,
                      [group.key]: !prev[group.key],
                    }))
                  }
                  aria-expanded={!collapsed}
                  className="mb-2 flex w-full items-center justify-between gap-2 py-0.5 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#2B3E78]/80 bg-[#0E183D] text-[#A9C2FF]">
                      <SportCategoryIcon
                        name={group.sportName}
                        className="h-4 w-4"
                      />
                    </span>
                    <h2 className="truncate font-[family-name:var(--font-poppins)] text-[15px] font-extrabold text-white">
                      {group.name}
                    </h2>
                    <span className="shrink-0 text-[12px] font-semibold text-[#7E8FB8] tabular-nums">
                      ·{" "}
                      {group.liveCount > 0
                        ? `${group.liveCount} live`
                        : `${group.items.length}`}
                    </span>
                  </div>
                  <ChevronDownIcon
                    className={`h-4 w-4 shrink-0 text-[#8E9FC9] transition-transform duration-200 ${
                      collapsed ? "-rotate-90" : ""
                    }`}
                  />
                </button>

                {!collapsed && (
                  <div className="overflow-hidden rounded-[20px] border border-[#243468]/75 bg-[#09102A]/88 divide-y divide-[#18244D]">
                    {group.items.map((match) => {
                      const homeName = match.home?.name?.trim() || match.name || "Home";
                      const awayName = match.away?.name?.trim() || "";
                      const hasScores =
                        match.is_live &&
                        match.home_score !== null &&
                        match.away_score !== null;

                      return (
                        <div
                          key={match.id}
                          className="flex items-center gap-3 px-3.5 py-3"
                        >
                          {/* Left Live / Time Column */}
                          <div className="flex w-[48px] shrink-0 flex-col items-center justify-center text-center">
                            {match.is_live ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-wide text-[#FF7B89]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                                  LIVE
                                </span>
                                <span className="mt-1 text-[12.5px] font-extrabold text-[#19CC88] tabular-nums">
                                  {formatLiveMinute(match)}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-[11px] font-bold text-[#94A5CE] tabular-nums">
                                  {formatCompactTime(match.start)}
                                </span>
                                <span className="mt-0.5 text-[9.5px] font-medium text-[#6F80AA]">
                                  {formatStartTime(match.start).split(",")[0]}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Middle Team Rows */}
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <TeamCircleLogo
                                  team={match.home}
                                  fallbackColor={match.home_color}
                                  size="sm"
                                />
                                <span className="truncate text-[13.5px] font-bold text-white">
                                  {homeName}
                                </span>
                              </div>
                              {hasScores && (
                                <span className="shrink-0 text-[15px] font-extrabold text-white tabular-nums">
                                  {match.home_score}
                                </span>
                              )}
                            </div>

                            {awayName && (
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <TeamCircleLogo
                                    team={match.away}
                                    fallbackColor={match.away_color}
                                    size="sm"
                                  />
                                  <span className="truncate text-[13.5px] font-bold text-white">
                                    {awayName}
                                  </span>
                                </div>
                                {hasScores && (
                                  <span className="shrink-0 text-[15px] font-extrabold text-white tabular-nums">
                                    {match.away_score}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Right Play Action Tile */}
                          {match.is_live ? (
                            <button
                              type="button"
                              onClick={() => setActiveMatch(match)}
                              aria-label={`${t("watchLive")} ${match.name || homeName}`}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-[#2E468A] bg-[#132258] text-[#B6CCFF] active:bg-[#3568FF] active:text-white transition-colors cursor-pointer"
                            >
                              <PlayIcon className="ml-0.5 h-4 w-4" />
                            </button>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-white/[0.08] bg-white/[0.03] text-[#647499]"
                            >
                              <ClockIcon className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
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
          match={activeMatch}
          onClose={() => setActiveMatch(null)}
        />
      )}
    </MobileShell>
  );
}
