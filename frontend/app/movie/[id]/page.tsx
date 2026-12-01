"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import MovieWatchView from "@/features/movies/view/MovieWatchView";

function MoviePageContent() {
  const params = useParams<{ id: string }>();
  const movieId = Array.isArray(params?.id) ? params.id[0] : params?.id ?? "";

  return <MovieWatchView key={movieId} movieId={movieId} />;
}

export default function MoviePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#080A12] text-white flex items-center justify-center">
          <span className="h-8 w-8 rounded-full border-2 border-[#2F6BFF] border-t-transparent animate-spin" />
        </div>
      }
    >
      <MoviePageContent />
    </Suspense>
  );
}
