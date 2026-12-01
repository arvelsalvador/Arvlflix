"use client";

import { CATALOG_FILTER_OPTIONS } from "../model/catalogConstants";
import type { CatalogSort } from "../model/catalogTypes";

interface CatalogSortBarProps {
  activeSort: CatalogSort;
  ariaLabel: string;
  countText?: string;
  catalogLayout: boolean;
  onSortChange: (sort: CatalogSort) => void;
}

export default function CatalogSortBar({
  activeSort,
  ariaLabel,
  countText,
  catalogLayout,
  onSortChange,
}: CatalogSortBarProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 ${
        catalogLayout
          ? "h-[64px] mb-2 border-t border-b border-white/[0.07]"
          : "mb-7"
      }`}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap items-center gap-2"
      >
        {catalogLayout && (
          <span className="mr-1 text-sm text-slate-500">Sort by:</span>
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
                catalogLayout ? "px-4 py-2 text-sm" : "px-3.5 py-1.5 text-xs"
              } rounded-full transition cursor-pointer ${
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

      {countText && (
        <span
          className={`${
            catalogLayout ? "text-sm" : "text-xs"
          } text-slate-500 tabular-nums`}
        >
          {countText}
        </span>
      )}
    </div>
  );
}
