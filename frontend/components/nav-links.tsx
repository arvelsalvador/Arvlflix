"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavTab } from "@/components/Navbar";

const LINKS: { id: NavTab; href: string; label: string }[] = [
  { id: "home", href: "/", label: "Home" },
  { id: "movies", href: "/movies", label: "Movies" },
  { id: "series", href: "/series", label: "Series" },
  { id: "anime", href: "/anime", label: "Anime" },
  { id: "sports", href: "/sports", label: "Sports" },
];

interface NavLinksProps {
  activeTab?: NavTab;
  onSelectTab?: (tab: NavTab) => void;
}

function NavLinksList({
  pathname,
  activeTab,
  onSelectTab,
}: NavLinksProps & { pathname: string | null }) {
  return (
    <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
      {LINKS.map(({ id, href, label }) => {
        const on =
          pathname !== null
            ? id === "home"
              ? pathname === "/"
              : pathname.startsWith(href)
            : activeTab === id;

        return (
          <Link
            key={href}
            href={href}
            data-tv-focusable=""
            onClick={(e) => {
              if (onSelectTab && id === "home" && pathname === "/") {
                e.preventDefault();
                onSelectTab(id);
              }
            }}
            className={`relative inline-flex items-center gap-1.5 py-6 text-sm transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#3568FF] after:transition-opacity ${
              on
                ? "text-white after:opacity-100"
                : "text-zinc-400 after:opacity-0 hover:text-white"
            }`}
          >
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function NavLinksWithPathname(props: NavLinksProps) {
  const pathname = usePathname();
  return <NavLinksList {...props} pathname={pathname} />;
}

export default function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<NavLinksList {...props} pathname={null} />}>
      <NavLinksWithPathname {...props} />
    </Suspense>
  );
}
