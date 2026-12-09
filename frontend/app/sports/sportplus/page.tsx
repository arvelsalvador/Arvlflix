import { Suspense } from "react";
import SportsNavbar from "@/components/SportsNavbar";
import SportplusHub from "@/components/SportplusHub";
import { getSportplusMatchesServer, getSportplusSidebar } from "@/lib/sportplus";

export const dynamic = "force-dynamic";

async function SportplusContent() {
  const [sidebar, matches] = await Promise.all([
    getSportplusSidebar("en"),
    getSportplusMatchesServer({ lang: "en" }),
  ]);

  return (
    <SportplusHub initialSidebar={sidebar} initialMatches={matches.items} />
  );
}

function SportplusSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-4">
      <div className="h-8 w-64 rounded bg-white/10" />
      <div className="flex gap-2">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-8 w-24 rounded-full bg-white/10" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-xl bg-white/5 arvl-shimmer" />
          ))}
        </div>
        <div className="lg:col-span-5 h-64 rounded-xl bg-white/5 arvl-shimmer" />
      </div>
    </div>
  );
}

export default function SportplusPage() {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-white">
      <SportsNavbar />
      <main className="animate-arvl-page-in relative z-20 flex-1 pt-2 sm:pt-4">
        <Suspense fallback={<SportplusSkeleton />}>
          <SportplusContent />
        </Suspense>
      </main>
    </div>
  );
}
