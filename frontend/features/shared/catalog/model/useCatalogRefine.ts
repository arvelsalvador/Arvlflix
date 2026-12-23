"use client";

import { useCallback, useMemo, useState } from "react";

export type CatalogYearFilter = "all" | "2026" | "2025" | "2024" | "2020s";
export type CatalogRatingFilter = "any" | "7" | "8";

export interface CatalogRefine {
  year: CatalogYearFilter;
  rating: CatalogRatingFilter;
  onYearChange: (year: CatalogYearFilter) => void;
  onRatingChange: (rating: CatalogRatingFilter) => void;
  onReset: () => void;
}

/** Client-side year / min-rating refinement shared by Movies, Series and Anime catalogs. */
export function useCatalogRefine() {
  const [year, setYear] = useState<CatalogYearFilter>("all");
  const [rating, setRating] = useState<CatalogRatingFilter>("any");

  const onReset = useCallback(() => {
    setYear("all");
    setRating("any");
  }, []);

  const apply = useCallback(
    <T extends { year?: number; rating?: number }>(items: T[]): T[] => {
      if (year === "all" && rating === "any") return items;
      const minRating = rating === "any" ? 0 : Number(rating);
      return items.filter((item) => {
        const y = item.year ?? 0;
        const yearOk =
          year === "all" ||
          (year === "2020s" ? y >= 2020 : y === Number(year));
        return yearOk && (item.rating ?? 0) >= minRating;
      });
    },
    [year, rating]
  );

  const refine: CatalogRefine = useMemo(
    () => ({
      year,
      rating,
      onYearChange: setYear,
      onRatingChange: setRating,
      onReset,
    }),
    [year, rating, onReset]
  );

  return { refine, apply, active: year !== "all" || rating !== "any" };
}
