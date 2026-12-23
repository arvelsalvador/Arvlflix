"use client";

interface PaginationProps {
  currentPage: number;
  hasMore: boolean;
  totalPages?: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  className?: string;
}

const WINDOW_SIZE = 5;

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

  // Build up to a 5-page window, clamped to knownTotalPages or currentPage when on the last page
  let startPage = Math.max(1, safePage - 2);
  let endPage = startPage + WINDOW_SIZE - 1;

  if (knownTotalPages !== undefined) {
    endPage = Math.min(endPage, knownTotalPages);
    startPage = Math.max(1, endPage - WINDOW_SIZE + 1);
  } else if (!effectiveHasMore) {
    endPage = safePage;
    startPage = Math.max(1, endPage - WINDOW_SIZE + 1);
  }

  const showEllipsis =
    knownTotalPages !== undefined ? endPage < knownTotalPages : effectiveHasMore;

  const pages: number[] = [];
  for (let p = startPage; p <= endPage; p++) {
    pages.push(p);
  }

  const handleSelect = (page: number) => {
    if (loading || page === safePage || page < 1) return;
    onPageChange(page);
  };

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-center ${className}`}
    >
      <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-[16px] border border-white/[0.09] bg-[#101424]/80 p-1 sm:gap-1.5 sm:p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.32)] backdrop-blur-xl">
        {safePage > 1 && (
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSelect(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 sm:h-9 items-center gap-1 sm:gap-1.5 rounded-[12px] border border-white/[0.08] bg-white/[0.05] px-2.5 sm:px-3.5 text-xs sm:text-sm font-medium text-slate-200 transition hover:border-white/15 hover:bg-white/[0.11] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6f96ff] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span className="hidden sm:inline">Previous</span>
          </button>
        )}

        {pages.map((page) => {
          const isActive = page === safePage;
          return (
            <button
              key={page}
              type="button"
              disabled={loading}
              aria-current={isActive ? "page" : undefined}
              onClick={() => handleSelect(page)}
              className={`h-8 min-w-[32px] sm:h-9 sm:min-w-[36px] rounded-[12px] px-2.5 sm:px-3 text-xs sm:text-sm tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6f96ff] disabled:cursor-not-allowed ${
                isActive
                  ? "bg-gradient-to-b from-[#4b83ff] to-[#2f6bff] font-semibold text-white shadow-[0_4px_14px_rgba(47,107,255,0.4)] ring-1 ring-white/20"
                  : "cursor-pointer font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {page}
            </button>
          );
        })}

        {showEllipsis && (
          <span
            aria-hidden="true"
            className="px-1 sm:px-1.5 text-xs sm:text-sm font-medium text-slate-500 select-none"
          >
            ...
          </span>
        )}

        {effectiveHasMore && (
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSelect(safePage + 1)}
            aria-label="Next page"
            className="inline-flex h-8 sm:h-9 items-center gap-1 sm:gap-1.5 rounded-[12px] border border-white/[0.08] bg-white/[0.05] px-2.5 sm:px-3.5 text-xs sm:text-sm font-medium text-slate-200 transition hover:border-white/15 hover:bg-white/[0.11] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6f96ff] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span className="hidden sm:inline">Next</span>
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  );
}
