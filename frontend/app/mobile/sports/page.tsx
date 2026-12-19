import { Suspense } from "react";
import MobileSportsView from "@/features/mobile-app/view/MobileSportsView";

export default function MobileSportsPage() {
  return (
    <Suspense fallback={<div className="apk-root min-h-dvh" />}>
      <MobileSportsView />
    </Suspense>
  );
}
