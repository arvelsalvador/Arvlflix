"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import type { MobileMediaKind } from "../model/mobileTypes";
import { BookmarkIcon } from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";

type SavedFilter = "all" | MobileMediaKind;

const SAVED_PAGE_SIZE = 15;

export default function MobileSavedView() {
  const { lang, t } = useMobileLang();
  const { savedItems, removeSaved } = useMobileSaved();
  const [filter, setFilter] = useState<SavedFilter>("all");
  const [page, setPage] = useState<number>(1);

  const filtered = useMemo(() => {
    if (filter === "all") return savedItems;
    return savedItems.filter((item) => item.kind === filter);
  }, [filter, savedItems]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / SAVED_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedFiltered = useMemo(() => {
    const start = (safePage - 1) * SAVED_PAGE_SIZE;
    return filtered.slice(start, start + SAVED_PAGE_SIZE);
  }, [filtered, safePage]);

  const handlePageChange = (nextPage: number, scrollTop = false) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const counts = useMemo(
    () => ({
      all: savedItems.length,
      movie: savedItems.filter((i) => i.kind === "movie").length,
      series: savedItems.filter((i) => i.kind === "series").length,
      anime: savedItems.filter((i) => i.kind === "anime").length,
    }),
    [savedItems]
  );

  const tabs: { id: SavedFilter; label: string; count: number }[] = [
    { id: "all", label: t("all"), count: counts.all },
    { id: "movie", label: t("movies"), count: counts.movie },
    { id: "series", label: t("series"), count: counts.series },
    { id: "anime", label: t("anime"), count: counts.anime },
  ];

  return (
    <MobileShell activeBottomTab="saved">
      <div className="pb-2">
        {/* Top Bar: Boxed Icon + Saved (matches More page) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#132258] text-white">
              <BookmarkIcon filled className="h-5 w-5" />
            </span>
            <h1 className="font-[family-name:var(--font-poppins)] text-[24px] font-extrabold tracking-[-0.02em] text-white">
              {t("saved")}
            </h1>
          </div>

          <span className="rounded-full border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] px-3 py-1 text-[12px] font-bold text-[#B6CCFF] tabular-nums">
            {savedItems.length}{" "}
            {savedItems.length === 1
              ? lang === "tl"
                ? "pamagat"
                : "title"
              : lang === "tl"
                ? "pamagat"
                : "titles"}
          </span>
        </div>

        {/* Top Watchlist Summary Card (matches More page hero card) */}
        <div className="mt-5 flex w-full items-center gap-3.5 rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-gradient-to-r from-[#132258]/80 via-[#0E1940]/90 to-[#0A112C]/95 p-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0A1336] text-[#A9C2FF]">
            <BookmarkIcon filled className="h-5 w-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-poppins)] text-[16px] font-extrabold leading-tight text-white">
              {lang === "tl" ? "Iyong Watchlist" : "Your Watchlist"}
            </p>
            <p className="mt-1 truncate text-[12px] leading-snug text-[#94A5CE] tabular-nums">
              {counts.movie} {t("movies")} · {counts.series} {t("series")} ·{" "}
              {counts.anime} {t("anime")}
            </p>
          </div>

          <Link
            href="/mobile/movies"
            className="shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#14255E]/75 px-3.5 py-2 text-[12.5px] font-bold text-white active:opacity-85 transition-opacity"
          >
            {lang === "tl" ? "Tingnan" : "Explore"}
          </Link>
        </div>

        {/* Filter Section */}
        <p className="mt-6 mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7D8FB8]">
          {lang === "tl" ? "KATEGORYA" : "CATEGORY"}
        </p>
        <div className="apk-no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPage(1);
                }}
                aria-pressed={active}
                className={`min-h-[40px] shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-[13px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "border-transparent bg-[#3568FF] text-white"
                    : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:bg-[#1A264F]"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {/* Saved Titles Content */}
        {filtered.length === 0 ? (
          <section className="mt-5 flex flex-col items-center rounded-[var(--apk-radius-lg)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#09102A]/88 px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0E183D] text-[#A9C2FF]">
              <BookmarkIcon className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-[family-name:var(--font-poppins)] text-[17px] font-extrabold text-white">
              {t("savedEmptyTitle")}
            </h2>
            <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-[#94A5CE]">
              {t("savedEmptyDesc")}
            </p>
            <Link
              href="/mobile/movies"
              className="apk-watch-cta mt-5 inline-flex min-h-[46px] items-center justify-center rounded-[var(--apk-radius-sm)] px-6 text-[14px] font-extrabold active:scale-[0.98] transition-transform"
            >
              {t("exploreMovies")}
            </Link>
          </section>
        ) : (
          <div className="mt-5">
            <p className="mb-3 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7D8FB8]">
              {lang === "tl" ? "MGA NAKA-SAVE" : "SAVED TITLES"}
            </p>

            {filtered.length > SAVED_PAGE_SIZE && (
              <div className="mb-3.5">
                <MobilePagination
                  page={safePage}
                  totalPages={totalPages}
                  hasMore={safePage < totalPages}
                  totalCountLabel={`${filtered.length.toLocaleString()} saved`}
                  onPageChange={(nextPage) => handlePageChange(nextPage, false)}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              {pagedFiltered.map((item) => (
                <PosterCard
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  variant="grid"
                  showRating
                  showKindBadge={filter === "all"}
                  onRemove={() => removeSaved(item.id, item.kind)}
                  removeLabel={t("remove")}
                />
              ))}
            </div>

            {filtered.length > SAVED_PAGE_SIZE && (
              <div className="mt-5">
                <MobilePagination
                  page={safePage}
                  totalPages={totalPages}
                  hasMore={safePage < totalPages}
                  totalCountLabel={`${filtered.length.toLocaleString()} saved`}
                  onPageChange={(nextPage) => handlePageChange(nextPage, true)}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </MobileShell>
  );
}
