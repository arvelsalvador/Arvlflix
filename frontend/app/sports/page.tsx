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
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-[#121c38]" />
          <div className="h-7 w-28 rounded-lg bg-white/10" />
        </div>
        <div className="h-9 w-28 rounded-full bg-rose-950/60" />
      </div>

      {/* Sport Pills */}
      <div className="flex flex-nowrap gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 w-28 shrink-0 rounded-2xl border border-white/[0.08] bg-[#0e1529]"
          />
        ))}
      </div>

      {/* Segmented Status Bar */}
      <div className="h-13 w-full rounded-2xl border border-white/[0.08] bg-[#0b1223]" />

      {/* Featured Carousel Skeleton */}
      <div className="flex gap-3.5 overflow-hidden">
        <div className="arvl-shimmer h-60 w-[86%] shrink-0 rounded-[24px] border border-white/[0.08] bg-[#0e172c] sm:w-[70%] md:w-[54%] lg:w-[46%]" />
        <div className="arvl-shimmer h-60 w-[86%] shrink-0 rounded-[24px] border border-white/[0.08] bg-[#0e172c]/70 sm:w-[70%] md:w-[54%] lg:w-[46%]" />
      </div>

      {/* Collapsible League Cards Skeleton */}
      <div className="grid grid-cols-1 gap-3.5 pt-2 lg:grid-cols-2 lg:gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="arvl-shimmer h-44 rounded-2xl border border-white/[0.08] bg-[#0c1326]"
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
