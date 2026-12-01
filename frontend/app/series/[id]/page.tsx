"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import SeriesWatchView from "@/features/series/view/SeriesWatchView";

function SeriesPageContent() {
  const params = useParams<{ id: string }>();
  const seriesId = Array.isArray(params?.id) ? params.id[0] : params?.id ?? "";

  return <SeriesWatchView key={seriesId} seriesId={seriesId} />;
}

export default function SeriesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#080A12] text-white flex items-center justify-center">
          <span className="h-8 w-8 rounded-full border-2 border-[#2F6BFF] border-t-transparent animate-spin" />
        </div>
      }
    >
      <SeriesPageContent />
    </Suspense>
  );
}
