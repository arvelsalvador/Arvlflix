"use client";

import { BackIcon, ChevronRightIcon } from "./MobileIcons";

interface MobilePaginationProps {
  page: number;
  totalPages: number | null;
  hasMore: boolean;
  totalCountLabel?: string;
  showSummary?: boolean;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
}

function buildPageNumbers(
  current: number,
  total: number | null,
  hasMore: boolean
): (number | "ellipsis")[] {
  const effectiveHasMore = total ? current < total : hasMore;

  if (total && total <= 4) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (current <= 3) {
    const pages = total ? [1, 2, 3].filter((p) => p <= total) : [1, 2, 3];
    return effectiveHasMore || (total !== null && total > 3)
      ? [...pages, "ellipsis"]
      : pages;
  }

  if (effectiveHasMore) {
    return [current - 1, current, current + 1, "ellipsis"];
  }

  return [current - 2, current - 1, current];
}

export default function MobilePagination({
  page,
  totalPages,
  hasMore,
  showSummary = false,
  loading = false,
  onPageChange,
}: MobilePaginationProps) {
  const effectiveTotal =
    totalPages && totalPages >= page
      ? totalPages
      : hasMore
        ? page + 1
        : page;

  if (effectiveTotal <= 1 && page <= 1 && !hasMore) {
    return null;
  }

  const canPrev = page > 1 && !loading;
  const canNext = (totalPages ? page < totalPages : hasMore) && !loading;
  const numbers = buildPageNumbers(page, totalPages, hasMore);

  return (
    <nav aria-label="Pagination" className="flex flex-col items-center gap-3">
      {showSummary && (
        <p className="text-[13px] font-medium tracking-[0.005em] text-[#92A3CD]">
          Page <strong className="font-bold text-white">{page}</strong>
        </p>
      )}

      <div className="apk-pager-dock inline-flex max-w-full items-center justify-center gap-1.5 p-1.5">
        {/* Previous Chevron Button */}
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          className="apk-pager-arrow flex h-[42px] w-[42px] shrink-0 items-center justify-center transition-all active:scale-95 active:opacity-85 cursor-pointer disabled:cursor-default disabled:active:scale-100"
        >
          <BackIcon className="h-[18px] w-[18px]" />
        </button>

        {/* Page Numbers + Dots */}
        <div className="flex items-center justify-center gap-1 px-0.5">
          {numbers.map((entry, idx) =>
            entry === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                className="inline-flex items-center gap-[4px] px-1 select-none"
                aria-hidden="true"
              >
                <span className="h-[4px] w-[4px] rounded-full bg-[#7A8BB8]" />
                <span className="h-[4px] w-[4px] rounded-full bg-[#7A8BB8]" />
                <span className="h-[4px] w-[4px] rounded-full bg-[#7A8BB8]" />
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                disabled={loading}
                onClick={() => {
                  if (entry !== page) onPageChange(entry);
                }}
                aria-current={entry === page ? "page" : undefined}
                className={`flex h-[42px] items-center justify-center text-[14.5px] font-bold tabular-nums transition-all cursor-pointer ${
                  entry === page
                    ? "apk-pager-active min-w-[42px] px-2.5"
                    : "min-w-[34px] rounded-[var(--apk-radius-sm)] px-1.5 text-[#B0BEE0] active:bg-white/10 active:text-white"
                }`}
              >
                {entry}
              </button>
            )
          )}
        </div>

        {/* Next Chevron Button */}
        <button
          type="button"
          disabled={!canNext}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          className="apk-pager-arrow-next flex h-[42px] w-[42px] shrink-0 items-center justify-center transition-all active:scale-95 active:opacity-85 cursor-pointer disabled:cursor-default disabled:active:scale-100"
        >
          <ChevronRightIcon className="h-[18px] w-[18px]" />
        </button>
      </div>
    </nav>
  );
}
