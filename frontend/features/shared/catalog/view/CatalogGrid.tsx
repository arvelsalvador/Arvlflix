import type { ReactNode } from "react";

export default function CatalogGrid({ children }: { children: ReactNode }) {
  return (
    <div className="tv-catalog-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-8">
      {children}
    </div>
  );
}
