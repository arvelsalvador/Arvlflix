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
    <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 py-6 space-y-6">
      <div className="h-12 w-64 rounded-lg bg-white/10" />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="h-9 w-24 shrink-0 rounded-full border border-white/10 bg-[#0b1b33]/50"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-52 rounded-2xl border border-white/10 bg-[#0b1b33]/40 arvl-shimmer"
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
      <main className="animate-arvl-page-in relative z-20 flex-1 pt-4 sm:pt-5">
        <Suspense fallback={<SportsSkeleton />}>
          <SportsContent />
        </Suspense>
      </main>
    </div>
  );
}
