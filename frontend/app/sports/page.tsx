import { Suspense } from "react";
import SportsNavbar from "@/components/SportsNavbar";
import SportsEventsBoard from "@/components/SportsEventsBoard";
import { getSportsEvents } from "@/lib/sports";

async function SportsEventsSection({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}) {
  const { league } = await searchParams;
  const events = await getSportsEvents();

  return <SportsEventsBoard initialEvents={events} league={league} />;
}

function SportsEventsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="flex gap-2 pb-1">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-9 w-16 shrink-0 rounded-full border border-white/10 bg-[#0b1b33]/50"
          />
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-white/10 bg-[#0b1b33]/40"
          >
            <div className="aspect-video arvl-shimmer" />
            <div className="space-y-2 p-3">
              <div className="h-4 w-3/4 rounded bg-white/10" />
              <div className="h-3 w-1/3 rounded bg-white/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SportsPage({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-white">
      <SportsNavbar />
      <main className="animate-arvl-page-in relative z-20 flex-1 pt-4 sm:pt-5">
        <Suspense fallback={<SportsEventsSkeleton />}>
          <SportsEventsSection searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
