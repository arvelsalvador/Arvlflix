"use client";

interface PaginationProps {
  currentPage: number;
  hasMore: boolean;
  loading?: boolean;
  onPageChange: (page: number) => void;
  className?: string;
}

const WINDOW_SIZE = 5;

export default function Pagination({
  currentPage,
  hasMore,
  loading = false,
  onPageChange,
  className = "",
}: PaginationProps) {
  const safePage = Math.max(1, currentPage);

  // Build a 5-page window: 1..5 on pages 1-3, then sliding around currentPage
  let startPage = Math.max(1, safePage - 2);
  let endPage = startPage + WINDOW_SIZE - 1;

  if (!hasMore) {
    endPage = safePage;
    startPage = Math.max(1, endPage - WINDOW_SIZE + 1);
  }

  const pages: number[] = [];
  for (let p = startPage; p <= endPage; p++) {
    pages.push(p);
  }

  // Hide pagination when on page 1 with no further pages
  if (safePage === 1 && !hasMore) {
    return null;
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
      <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-[#101424]/85 backdrop-blur-md border border-white/[0.08] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
        {safePage > 1 && (
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSelect(safePage - 1)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-sm font-medium text-slate-200 bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.12] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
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
            Previous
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
              className={`h-9 min-w-[36px] px-3 rounded-full text-sm tabular-nums transition cursor-pointer disabled:cursor-not-allowed ${
                isActive
                  ? "bg-[#2F6BFF] text-white font-semibold shadow-[0_4px_14px_rgba(47,107,255,0.45)]"
                  : "text-slate-300 font-medium hover:text-white hover:bg-white/[0.08]"
              }`}
            >
              {page}
            </button>
          );
        })}

        {hasMore && (
          <>
            <span
              aria-hidden="true"
              className="px-1.5 text-sm font-medium text-slate-500 select-none"
            >
              ...
            </span>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleSelect(safePage + 1)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-sm font-medium text-slate-200 bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.12] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Next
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
          </>
        )}
      </div>
    </nav>
  );
}
