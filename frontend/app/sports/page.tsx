import { Suspense } from "react";
import SportsNavbar from "@/components/SportsNavbar";
import SportplusHub from "@/components/SportplusHub";
import { getSportplusMatchesServer, getSportplusSidebar } from "@/lib/sportplus";

export const dynamic = "force-dynamic";

async function SportsContent() {
  const [sidebar, matches] = await Promise.all([
    getSportplusSidebar("en"),
    getSportplusMatchesServer({ lang: "en" }),
  ]);

  return (
    <SportplusHub
      initialSidebar={sidebar}
      initialMatches={matches.items}
      initialHighlights={matches.highlights ?? []}
    />
  );
}

function SportsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-4 px-3.5 py-3 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="h-8 w-32 rounded-lg bg-white/10 sm:h-12 sm:w-48 md:h-14 md:w-56" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-rose-950/60" />
      </div>

      {/* Sport Pills */}
      <div className="flex flex-nowrap gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 w-28 shrink-0 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0e1529]"
          />
        ))}
      </div>

      {/* Segmented Status Bar */}
      <div className="h-12 w-full rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#080e1d]/90 sm:w-80" />

      {/* Bento Grid Skeleton: 3-col Hero + 1-col Card + 4-col Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="arvl-shimmer h-[222px] rounded-[var(--arvl-radius-lg)] bg-[#141b36] sm:col-span-2 lg:col-span-3" />
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="arvl-shimmer h-[222px] rounded-[var(--arvl-radius-md)] bg-[#0c1326]"
          />
        ))}
      </div>
    </div>
  );
}

export default function SportsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-white">
      <SportsNavbar />
      <main className="animate-arvl-page-in relative z-20 flex-1 pt-2 sm:pt-4">
        <Suspense fallback={<SportsSkeleton />}>
          <SportsContent />
        </Suspense>
      </main>
    </div>
  );
}
