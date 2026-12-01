"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import AnimeWatchView from "@/features/anime/view/AnimeWatchView";

function AnimePageContent() {
  const params = useParams<{ id: string }>();
  const animeId = Array.isArray(params?.id) ? params.id[0] : params?.id ?? "";

  return <AnimeWatchView key={animeId} animeId={animeId} />;
}

export default function AnimePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#080A12] text-white flex items-center justify-center">
          <span className="h-8 w-8 rounded-full border-2 border-[#2F6BFF] border-t-transparent animate-spin" />
        </div>
      }
    >
      <AnimePageContent />
    </Suspense>
  );
}
