import { Suspense } from "react";
import { notFound } from "next/navigation";
import MobileWatchView from "@/features/mobile-app/view/MobileWatchView";
import type { MobileMediaKind } from "@/features/mobile-app/model/mobileTypes";

export default async function MobileWatchPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  const normalized = type.toLowerCase();
  const kind: MobileMediaKind | null =
    normalized === "movie"
      ? "movie"
      : normalized === "series" || normalized === "tv"
        ? "series"
        : normalized === "anime"
          ? "anime"
          : null;

  if (!kind || !id) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="apk-root min-h-dvh" />}>
      <MobileWatchView kind={kind} mediaId={id} />
    </Suspense>
  );
}
