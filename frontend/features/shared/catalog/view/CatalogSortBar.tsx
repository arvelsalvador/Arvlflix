"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATALOG_FILTER_OPTIONS } from "../model/catalogConstants";
import type { CatalogSort } from "../model/catalogTypes";
import type {
  CatalogRefine,
  CatalogRatingFilter,
  CatalogYearFilter,
} from "../model/useCatalogRefine";

interface CatalogSortBarProps {
  activeSort: CatalogSort;
  ariaLabel: string;
  countText?: string;
  catalogLayout: boolean;
  canClear?: boolean;
  refine?: CatalogRefine;
  rightSlot?: ReactNode;
  onSortChange: (sort: CatalogSort) => void;
  onClearFilters?: () => void;
}

const YEARS: { id: CatalogYearFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "2026", label: "2026" },
  { id: "2025", label: "2025" },
  { id: "2024", label: "2024" },
  { id: "2020s", label: "2020+" },
];

const RATINGS: { id: CatalogRatingFilter; label: string }[] = [
  { id: "any", label: "All" },
  { id: "7", label: "7.0+" },
  { id: "8", label: "8.0+" },
];

const CONTROL =
  "inline-flex min-h-[42px] items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] px-4 text-[14px] font-bold transition-colors cursor-pointer";
const CONTROL_IDLE = "border-[var(--arvl-outline-color)] bg-[#0D1638] text-[#DCE6FF] hover:bg-[#121F4E]";
const CONTROL_ON = "border-transparent bg-[#3568FF] text-white hover:bg-[#4778FF]";

export default function CatalogSortBar({
  activeSort,
  ariaLabel,
  countText,
  canClear = false,
  refine,
  rightSlot,
  onSortChange,
  onClearFilters,
}: CatalogSortBarProps) {
  const [sortOpen, setSortOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!sortRef.current?.contains(e.target as Node)) setSortOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [sortOpen]);

  const activeLabel =
    CATALOG_FILTER_OPTIONS.find((o) => o.id === activeSort)?.label ?? "Sort";
  const activeCount =
    (refine && refine.year !== "all" ? 1 : 0) +
    (refine && refine.rating !== "any" ? 1 : 0);
  const clearable = canClear || activeCount > 0;

  const handleClear = () => {
    refine?.onReset();
    onClearFilters?.();
  };

  return (
    <div className="mb-2.5 sm:mb-3 mt-0.5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={ariaLabel}>
        <div ref={sortRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSortOpen((v) => !v);
              setFiltersOpen(false);
            }}
            aria-expanded={sortOpen}
            aria-haspopup="listbox"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#14B87A] px-4 text-[14px] font-extrabold text-[#041810] transition-colors hover:bg-[#10A16A] cursor-pointer"
          >
            <span>{activeLabel}</span>
            <svg
              className={`h-4 w-4 transition-transform ${sortOpen ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {sortOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-[46px] z-30 min-w-[168px] overflow-hidden rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B1333] p-1 shadow-2xl"
            >
              {CATALOG_FILTER_OPTIONS.map((opt) => {
                const active = opt.id === activeSort;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSortChange(opt.id);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center rounded-[var(--arvl-radius-xs)] px-3 py-2 text-left text-[13px] font-bold transition-colors cursor-pointer ${
                      active ? "bg-[#3568FF] text-white" : "text-[#CBD6F2] hover:bg-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {refine && (
          <>
            <button
              type="button"
              onClick={() => {
                setFiltersOpen((v) => !v);
                setSortOpen(false);
              }}
              aria-expanded={filtersOpen}
              className={`${CONTROL} ${filtersOpen || activeCount > 0 ? CONTROL_ON : CONTROL_IDLE}`}
            >
              <svg
                className={`h-4 w-4 ${filtersOpen || activeCount > 0 ? "text-white" : "text-[#A7B5D8]"}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0" />
                <circle cx="16" cy="6" r="2" />
                <circle cx="8" cy="12" r="2" />
                <circle cx="18" cy="18" r="2" />
              </svg>
              <span>Filters</span>
              {activeCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10.5px] font-extrabold text-[#3568FF]">
                  {activeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                refine.onYearChange(refine.year === "2026" ? "all" : "2026")
              }
              aria-pressed={refine.year === "2026"}
              className={`${CONTROL} ${
                refine.year !== "all" ? CONTROL_ON : CONTROL_IDLE
              }`}
            >
              {refine.year === "all" ? "2026" : YEARS.find((y) => y.id === refine.year)?.label}
            </button>
          </>
        )}

        {onClearFilters && clearable && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex min-h-[42px] items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] px-4 text-[14px] font-bold text-red-400 transition-colors hover:text-red-300 cursor-pointer"
          >
            Clear
          </button>
        )}

        {rightSlot ? (
          <div className="relative z-20 flex w-full items-center gap-3 md:ml-auto md:w-auto md:-translate-y-12">
            {countText && (
              <span className="hidden xl:inline text-xs sm:text-sm text-slate-500 tabular-nums shrink-0">
                {countText}
              </span>
            )}
            {rightSlot}
          </div>
        ) : (
          countText && (
            <span className="ml-auto text-xs sm:text-sm text-slate-500 tabular-nums">
              {countText}
            </span>
          )
        )}
      </div>

      {refine && filtersOpen && (
        <div className="mt-2.5 space-y-3 rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B1333]/90 p-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E9FC9]">
              Release Year
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {YEARS.map((y) => (
                <button
                  key={y.id}
                  type="button"
                  onClick={() => refine.onYearChange(y.id)}
                  className={`min-h-[34px] rounded-[var(--arvl-radius-xs)] border-[1.7px] px-3 text-xs font-bold cursor-pointer ${
                    refine.year === y.id
                      ? "border-transparent bg-[#3568FF] text-white"
                      : "border-[var(--arvl-outline-color)] bg-[#09112D] text-[#B6C7EF] hover:text-white"
                  }`}
                >
                  {y.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E9FC9]">
              Min Rating
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RATINGS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => refine.onRatingChange(r.id)}
                  className={`min-h-[34px] rounded-[var(--arvl-radius-xs)] border-[1.7px] px-3 text-xs font-bold cursor-pointer ${
                    refine.rating === r.id
                      ? "border-transparent bg-[#3568FF] text-white"
                      : "border-[var(--arvl-outline-color)] bg-[#09112D] text-[#B6C7EF] hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
