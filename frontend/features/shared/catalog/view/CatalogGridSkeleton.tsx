"use client";

import { CATALOG_SKELETON_COUNT } from "../model/catalogConstants";

interface CatalogGridSkeletonProps {
  count?: number;
  compactMeta?: boolean;
}

export default function CatalogGridSkeleton({
  count = CATALOG_SKELETON_COUNT,
  compactMeta = false,
}: CatalogGridSkeletonProps) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-2.5 gap-y-4 sm:gap-x-5 sm:gap-y-8">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden arvl-shimmer border border-white/[0.08]">
            <div className="absolute top-2.5 left-2.5 h-4 w-12 rounded-full bg-white/[0.08]" />
          </div>
          <div className="mt-3 space-y-2 px-0.5">
            <div className="h-4 w-4/5 rounded arvl-shimmer" />
            {compactMeta ? (
              <div className="h-3.5 w-1/2 rounded arvl-shimmer" />
            ) : (
              <>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="h-3.5 w-10 rounded arvl-shimmer" />
                  <div className="h-4 w-16 rounded arvl-shimmer" />
                </div>
                <div className="h-3 w-2/5 rounded arvl-shimmer" />
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
