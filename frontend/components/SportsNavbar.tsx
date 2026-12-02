"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import { NAV_TAB_ROUTES } from "@/features/shared/catalog/model/catalogConstants";
import { useMyList } from "@/lib/myList";

export default function SportsNavbar() {
  const router = useRouter();
  const { myList } = useMyList();

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      router.push(NAV_TAB_ROUTES[tab]);
    },
    [router]
  );

  return (
    <Navbar
      activeTab="sports"
      myListCount={myList.length}
      onSelectTab={handleSelectTab}
    />
  );
}
