import * as React from "react";
import { renderToString } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins that record whether each home ever mounted (ran its effects).
const mounted = vi.hoisted(() => ({ analytics: 0, search: 0 }));
vi.mock("@/components/home/analytics-home", () => ({
  AnalyticsHome: () => {
    React.useEffect(() => {
      mounted.analytics += 1;
    }, []);
    return <p>analytics home</p>;
  },
}));
vi.mock("@/components/home/search-home", () => ({
  SearchHome: () => {
    React.useEffect(() => {
      mounted.search += 1;
    }, []);
    return <p>search home</p>;
  },
}));

import Home from "@/app/(app)/page";
import { HomePageTypeProvider } from "@/components/home-page-provider";

const page = (
  <HomePageTypeProvider>
    <Home />
  </HomePageTypeProvider>
);

/** Server-render the page, then hydrate it in the browser, like a real load. */
async function loadPage() {
  const container = document.createElement("div");
  container.innerHTML = renderToString(page);
  document.body.appendChild(container);
  await act(async () => {
    render(page, { container, hydrate: true });
  });
}

describe("Home page", () => {
  beforeEach(() => {
    localStorage.clear();
    mounted.analytics = 0;
    mounted.search = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never mounts the analytics home when search is the saved choice", async () => {
    localStorage.setItem("home-page-type", "search");

    await loadPage();

    expect(screen.getByText("search home")).toBeInTheDocument();
    expect(mounted.analytics).toBe(0);
    expect(mounted.search).toBe(1);
  });

  it("shows the analytics home by default", async () => {
    await loadPage();

    expect(screen.getByText("analytics home")).toBeInTheDocument();
    expect(mounted.analytics).toBe(1);
    expect(mounted.search).toBe(0);
  });
});
