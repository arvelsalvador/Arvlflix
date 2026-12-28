"use client";

interface PaginationProps {
  currentPage: number;
  hasMore: boolean;
  totalPages?: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  className?: string;
}

export function buildPageNumbers(
  current: number,
  total: number | null | undefined,
  hasMore: boolean
): (number | "ellipsis")[] {
  const effectiveHasMore =
    total !== undefined && total !== null ? current < total : hasMore;

  if (total !== undefined && total !== null && total <= 4) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (current <= 3) {
    const pages =
      total !== undefined && total !== null
        ? [1, 2, 3].filter((p) => p <= total)
        : [1, 2, 3];
    return effectiveHasMore || (total !== undefined && total !== null && total > 3)
      ? [...pages, "ellipsis"]
      : pages;
  }

  if (effectiveHasMore) {
    return [current - 1, current, current + 1, "ellipsis"];
  }

  return [current - 2, current - 1, current];
}

export default function Pagination({
  currentPage,
  hasMore,
  totalPages,
  loading = false,
  onPageChange,
  className = "",
}: PaginationProps) {
  const safePage = Math.max(1, currentPage);
  const knownTotalPages =
    typeof totalPages === "number" && Number.isFinite(totalPages) && totalPages >= 1
      ? Math.floor(totalPages)
      : undefined;

  const effectiveHasMore =
    knownTotalPages !== undefined ? safePage < knownTotalPages : hasMore;

  // Hide pagination when there is only 1 page (or on page 1 with no further pages)
  if (
    (knownTotalPages !== undefined && knownTotalPages <= 1) ||
    (safePage === 1 && !effectiveHasMore)
  ) {
    return null;
  }

  const canPrev = safePage > 1 && !loading;
  const canNext = effectiveHasMore && !loading;
  const entries = buildPageNumbers(safePage, knownTotalPages, hasMore);

  const handleSelect = (page: number) => {
    if (loading || page === safePage || page < 1) return;
    onPageChange(page);
  };

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-center ${className}`}
    >
      <div className="inline-flex max-w-full items-center justify-center gap-1.5 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B122C]/80 p-1.5 shadow-[0_10px_28px_rgba(2,5,18,0.55),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl">
        {/* Previous Chevron Button */}
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => handleSelect(safePage - 1)}
          aria-label="Previous page"
          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0D1638] text-[#C9D2F0] transition-all hover:bg-[#131F4A] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] cursor-pointer disabled:cursor-default disabled:bg-[#111A36]/45 disabled:text-[#C9D2F0]/35 disabled:hover:bg-[#111A36]/45 disabled:hover:text-[#C9D2F0]/35 disabled:active:scale-100"
        >
          <svg
            className="h-[18px] w-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        {/* Page Numbers + 3-Dot Ellipsis */}
        <div className="flex items-center justify-center gap-1 px-0.5">
          {entries.map((entry, idx) =>
            entry === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="inline-flex items-center gap-[4px] px-1 select-none"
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
                aria-current={entry === safePage ? "page" : undefined}
                onClick={() => handleSelect(entry)}
                className={`flex h-[42px] items-center justify-center rounded-[var(--arvl-radius-sm)] text-[14.5px] font-bold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] cursor-pointer disabled:cursor-not-allowed ${
                  entry === safePage
                    ? "min-w-[42px] border-[1.7px] border-transparent bg-[#3568FF] px-2.5 text-white"
                    : "min-w-[34px] px-1.5 text-[#B0BEE0] hover:bg-white/[0.08] hover:text-white"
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
          onClick={() => handleSelect(safePage + 1)}
          aria-label="Next page"
          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0D1638] text-[#C9D2F0] transition-all hover:bg-[#131F4A] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] cursor-pointer disabled:cursor-default disabled:bg-[#111A36]/45 disabled:text-[#C9D2F0]/35 disabled:hover:bg-[#111A36]/45 disabled:hover:text-[#C9D2F0]/35 disabled:active:scale-100"
        >
          <svg
            className="h-[18px] w-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
