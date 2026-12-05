import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SportsNavbar from "@/components/SportsNavbar";
import SportsPlayer from "@/components/SportsPlayer";
import MatchAnalyticsPanel from "@/components/MatchAnalyticsPanel";
import WatchHelpButton from "@/components/WatchHelpButton";
import {
  getEventMirrors,
  getSportsEvent,
  getSportsEventAnalytics,
} from "@/lib/sports";

async function SportsEventDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [event, analytics] = await Promise.all([
    getSportsEvent(slug),
    getSportsEventAnalytics(slug),
  ]);

  if (!event) {
    notFound();
  }

  const mirrors = getEventMirrors(event);
  const title = event.title || `${event.home} vs ${event.away}`;
  const isLive = event.status === "in";
  const isEnded = event.status === "post";

  return (
    <div className="mx-auto max-w-5xl px-3.5 sm:px-6 py-4 sm:py-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/sports"
          className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-[#0b1630]/60 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition duration-200 hover:border-[#4F8BFF]/55 hover:bg-[#13254d]/80 hover:text-white hover:shadow-[0_0_18px_rgba(79,139,255,0.28)]"
        >
          <svg
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>Back to Live Sports</span>
        </Link>
        <WatchHelpButton
          variant="sports"
          className="rounded-full border-white/15 bg-[#0b1630]/60 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold backdrop-blur-md"
        />
      </div>

      <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          {event.home_logo && (
            <Image
              src={event.home_logo}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-8 sm:size-10 shrink-0 object-contain"
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-zinc-300 uppercase">
                {event.league}
              </span>
              {isLive ? (
                <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <span className="size-1.5 animate-pulse rounded-full bg-white" />
                  NOW SHOWING
                </span>
              ) : isEnded ? (
                <>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 uppercase">
                    Final
                  </span>
                  {event.home_score && event.away_score && (
                    <span className="text-xs font-semibold text-blue-300">
                      {event.home_score} – {event.away_score}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="rounded bg-accent/20 px-2 py-0.5 text-[10px] font-semibold text-blue-300 uppercase">
                    Not Started Yet
                  </span>
                  <span className="text-xs text-zinc-400">
                    {new Date(event.starts_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-white sm:text-3xl leading-snug">
              {title}
            </h1>
            {(event.home_record || event.away_record || event.status_detail) && (
              <p className="mt-1 text-xs text-slate-400">
                {[
                  event.home_record ? `${event.home_abbr || "Home"} (${event.home_record})` : null,
                  event.away_record ? `${event.away_abbr || "Away"} (${event.away_record})` : null,
                  event.status_detail || null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
          {event.away_logo && (
            <Image
              src={event.away_logo}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-8 sm:size-10 shrink-0 object-contain"
            />
          )}
        </div>
      </div>

      <div className="mt-4 sm:mt-6">
        <SportsPlayer
          slug={event.slug}
          title={title}
          mirrors={mirrors}
          highlights={event.highlights ?? []}
          youtubeHighlights={event.youtube_highlights ?? []}
          status={event.status}
          startsAt={event.starts_at}
        />
      </div>

      <div className="mt-6 sm:mt-8">
        <MatchAnalyticsPanel
          slug={event.slug}
          initialAnalytics={analytics}
          autoRefreshLive={isLive}
        />
      </div>
    </div>
  );
}

function SportsDetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="h-5 w-36 rounded bg-white/10" />
      <div className="mt-6 h-9 w-72 rounded bg-white/10" />
      <div className="mt-6 aspect-video w-full rounded-xl arvl-shimmer" />
    </div>
  );
}

export default function SportsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-white">
      <SportsNavbar />
      <main className="flex-1">
        <Suspense fallback={<SportsDetailSkeleton />}>
          <SportsEventDetail params={params} />
        </Suspense>
      </main>
    </div>
  );
}
