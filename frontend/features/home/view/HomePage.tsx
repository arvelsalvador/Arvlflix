"use client";

import { useHomeController } from "@/features/home/controller/useHomeController";
import HomeView from "@/features/home/view/HomeView";

export default function HomePage() {
  const controller = useHomeController();
  return <HomeView controller={controller} />;
}
