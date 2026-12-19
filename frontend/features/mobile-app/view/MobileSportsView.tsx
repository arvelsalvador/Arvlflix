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
  type SportplusTeam,
} from "@/lib/sportplus";
import { useMobileLang } from "../model/mobileI18n";
import { BackIcon, PlayIcon, RefreshIcon, TrophyIcon } from "./MobileIcons";
import MobileShell from "./MobileShell";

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

function getTeamInitials(name: string): string {
  const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function TeamBadge({ team }: { team?: SportplusTeam }) {
  const [failed, setFailed] = useState(false);
  const name = team?.name || "Team";
  const src =
    team?.logoUrl || (team?.espnId ? `/api/img/${team.espnId}` : null);
  const bgColor = team?.color ? `#${team.color.replace(/^#/, "")}` : "#1B2E6E";

  if (src && !failed) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0E183D] border border-[#283972] p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-[10px] font-extrabold text-white"
      style={{ backgroundColor: bgColor }}
      aria-hidden="true"
    >
      {getTeamInitials(name)}
    </span>
  );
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
        <div className="apk-card rounded-[18px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#9EB0DC]">
              {t("mainServers")}
            </span>
            {match.is_live && (
              <span className="rounded-full bg-red-500/20 border border-red-400/40 px-2 py-0.5 text-[10px] font-extrabold text-red-300">
                {t("live")}
              </span>
            )}
          </div>

          {streams.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {streams.map((st, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={`${st.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`min-h-[42px] rounded-[12px] border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-[#14B87A] bg-[#14B87A] text-[#041810]"
                        : "border-[#2B3C73] bg-[#0E183E] text-[#D7E3FF]"
                    }`}
                  >
                    {st.label || `Stream ${idx + 1}`}
                    {st.quality ? ` · ${st.quality}` : ""}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#8D9EC8]">
              {t("streamSwitchHint")}
            </p>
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

  const liveTotal = useMemo(
    () => matches.filter((m) => m.is_live).length,
    [matches]
  );

  return (
    <MobileShell activeBottomTab="sports">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.02em] text-white">
            {t("sports")}
          </h1>
          {liveTotal > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-400/40 px-2.5 py-0.5 text-[11px] font-extrabold text-red-300">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              {liveTotal} {t("live")}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setLiveOnly((v) => !v)}
          aria-pressed={liveOnly}
          className={`min-h-[38px] rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
            liveOnly
              ? "border-red-400 bg-red-500/25 text-red-200"
              : "border-[#283972] bg-[#0D1638] text-[#B6C7EF]"
          }`}
        >
          {t("liveOnly")}
        </button>
      </div>

      {/* Sport Filter Strip */}
      <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={() => setSelectedSportId("all")}
          aria-pressed={selectedSportId === "all"}
          className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
            selectedSportId === "all"
              ? "border-white bg-[#2E6BFF] text-white"
              : "border-[#27386E] bg-[#0D1638] text-[#A9B9E2]"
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
              onClick={() => setSelectedSportId(sid)}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-white bg-[#2E6BFF] text-white"
                  : "border-[#27386E] bg-[#0D1638] text-[#A9B9E2]"
              }`}
            >
              {sport.name}
            </button>
          );
        })}
      </div>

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
        <div className="mt-4 space-y-3">
          {filteredMatches.map((match) => (
            <article
              key={match.id}
              className="apk-card rounded-[18px] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11.5px] font-bold text-[#93A4CE]">
                  {match.tournament_name || match.sport_name || "Match"}
                </span>
                {match.is_live ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-500/20 border border-red-400/40 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                    {t("live")}
                  </span>
                ) : (
                  <span className="shrink-0 text-[11px] font-semibold text-[#8C9DC8]">
                    {formatStartTime(match.start)}
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge team={match.home} />
                    <span className="truncate text-[14.5px] font-bold text-white">
                      {match.home?.name || "Home"}
                    </span>
                  </div>
                  {match.is_live && match.home_score !== null && (
                    <span className="text-[16px] font-extrabold text-[#19CC88]">
                      {match.home_score}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge team={match.away} />
                    <span className="truncate text-[14.5px] font-bold text-white">
                      {match.away?.name || "Away"}
                    </span>
                  </div>
                  {match.is_live && match.away_score !== null && (
                    <span className="text-[16px] font-extrabold text-[#19CC88]">
                      {match.away_score}
                    </span>
                  )}
                </div>
              </div>

              {match.is_live && (
                <button
                  type="button"
                  onClick={() => setActiveMatch(match)}
                  className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#14B87A] text-[14px] font-extrabold text-[#041810] active:bg-[#10A16A] transition-colors cursor-pointer"
                >
                  <PlayIcon className="h-3.5 w-3.5" />
                  <span>{t("watchLive")}</span>
                </button>
              )}
            </article>
          ))}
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
