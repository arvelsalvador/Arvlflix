"use client";

import ScrollableFilterRow from "@/components/ScrollableFilterRow";
import { CATALOG_FILTER_OPTIONS } from "../model/catalogConstants";
import type { CatalogSort } from "../model/catalogTypes";

interface CatalogSortBarProps {
  activeSort: CatalogSort;
  ariaLabel: string;
  countText?: string;
  catalogLayout: boolean;
  canClear?: boolean;
  onSortChange: (sort: CatalogSort) => void;
  onClearFilters?: () => void;
}

export default function CatalogSortBar({
  activeSort,
  ariaLabel,
  countText,
  catalogLayout,
  canClear = false,
  onSortChange,
  onClearFilters,
}: CatalogSortBarProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 sm:gap-3 ${
        catalogLayout
          ? "min-h-0 sm:min-h-[64px] py-2 sm:py-3 mb-2 border-t border-b border-white/[0.07]"
          : "mb-5 sm:mb-7"
      }`}
    >
      <ScrollableFilterRow
        className="w-full sm:w-auto"
        innerClassName="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 sm:overflow-visible"
      >
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 shrink-0"
        >
          {catalogLayout && (
            <span className="hidden sm:inline mr-1 text-sm text-slate-500">Sort by:</span>
          )}
          {CATALOG_FILTER_OPTIONS.map((option) => {
            const active = activeSort === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSortChange(option.id)}
                className={`${
                  catalogLayout ? "px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" : "px-3 py-1 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-xs"
                } shrink-0 whitespace-nowrap rounded-full transition cursor-pointer ${
                  active
                    ? "bg-white text-[#0B0E17] font-semibold shadow-[0_4px_14px_rgba(255,255,255,0.16)]"
                    : "bg-[#151A2C] border border-white/[0.06] text-slate-400 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/15"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {onClearFilters && (
          <>
            <span
              aria-hidden="true"
              className="inline-block shrink-0 mx-1 sm:mx-1.5 h-5 sm:h-6 w-px bg-white/20"
            />
            <button
              type="button"
              onClick={onClearFilters}
              disabled={!canClear}
              className={`${
                catalogLayout ? "px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" : "px-3 py-1 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-xs"
              } shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 sm:gap-2 rounded-full border font-semibold transition ${
                canClear
                  ? "border-white/30 bg-[#0d142a]/80 text-red-400 hover:bg-[#162040] hover:border-white/45 hover:text-red-300 cursor-pointer"
                  : "border-white/15 bg-[#0d142a]/40 text-red-400/45 cursor-not-allowed"
              }`}
            >
              <svg
                className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
              <span>Clear</span>
            </button>
          </>
        )}
      </ScrollableFilterRow>

      {countText && (
        <span
          className={`${
            catalogLayout ? "text-xs sm:text-sm" : "text-[11px] sm:text-xs"
          } text-slate-500 tabular-nums`}
        >
          {countText}
        </span>
      )}
    </div>
  );
}
