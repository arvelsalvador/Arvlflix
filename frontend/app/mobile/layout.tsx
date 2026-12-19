import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./mobile.css";

export const metadata: Metadata = {
  title: "ArvlFlix",
  description: "ArvlFlix Mobile App — Movies, Series, Anime, and Live Sports.",
};

export default function MobileAppLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
