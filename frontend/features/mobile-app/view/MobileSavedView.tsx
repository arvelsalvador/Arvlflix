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
  const { t } = useMobileLang();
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
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.02em] text-white">
          {t("saved")}
        </h1>
        <span className="rounded-full border border-[#2C3E78] bg-[#10193C] px-3 py-1 text-xs font-extrabold text-[#B6CCFF]">
          {savedItems.length}
        </span>
      </div>

      {/* Category Filter Chips */}
      <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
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
              className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-white bg-[#2E6BFF] text-white"
                  : "border-[#27386E] bg-[#0D1638] text-[#A6B6DF]"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="apk-card mt-8 flex flex-col items-center rounded-[22px] px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2C3E78] bg-[#101A42] text-[#4B82FF]">
            <BookmarkIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-white">
            {t("savedEmptyTitle")}
          </h2>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#93A4CE]">
            {t("savedEmptyDesc")}
          </p>
          <Link
            href="/mobile/movies"
            className="mt-5 inline-flex min-h-[46px] items-center justify-center rounded-[14px] bg-[#14B87A] px-6 text-sm font-extrabold text-[#041810] active:bg-[#10A16A]"
          >
            {t("exploreMovies")}
          </Link>
        </div>
      ) : (
        <>
          {filtered.length > SAVED_PAGE_SIZE && (
            <div className="mt-3.5">
              <MobilePagination
                page={safePage}
                totalPages={totalPages}
                hasMore={safePage < totalPages}
                totalCountLabel={`${filtered.length.toLocaleString()} saved`}
                onPageChange={(nextPage) => handlePageChange(nextPage, false)}
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-3">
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
        </>
      )}
    </MobileShell>
  );
}
