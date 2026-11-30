"use client";

import { AnalyticsHome } from "@/components/home/analytics-home";
import { SearchHome } from "@/components/home/search-home";
import { useHomePageType } from "@/components/home-page-provider";
import { useHydrated } from "@/hooks/use-hydrated";

export default function Home() {
  const { homePageType } = useHomePageType();
  const hydrated = useHydrated();

  if (!hydrated) return null;

  switch (homePageType) {
    case "search":
      return <SearchHome />;
    case "analytics":
    default:
      return <AnalyticsHome />;
  }
}
