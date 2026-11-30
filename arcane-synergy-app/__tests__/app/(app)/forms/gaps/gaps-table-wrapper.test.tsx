import * as React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: vi.fn() }));

// The real table is heavy and not under test; record the props it receives.
const tableProps = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
vi.mock("@/app/(app)/forms/gaps/data-table", () => ({
  DataTable: (props: Record<string, unknown>) => {
    tableProps.current = props;
    return null;
  },
}));

import { useSession } from "next-auth/react";
import {
  GapsTableWrapper,
  SEARCH_DEBOUNCE_MS,
} from "@/app/(app)/forms/gaps/gaps-table-wrapper";
import type { Gap, GapFilterOptions, GapFilters } from "@/app/(app)/forms/gaps/columns";

type Props = {
  data: Gap[];
  pageIndex: number;
  isLoading: boolean;
  searchValue: string;
  filters: GapFilters;
  onSearchChange: (value: string) => void;
  onFilterChange: (key: keyof GapFilters, value: string) => void;
  onPageChange: (index: number) => void;
};
const table = () => tableProps.current as unknown as Props;

const gap = (memberId: string) =>
  ({ insurance: "AETNA", memberId, metricType: "BCS" }) as Gap;

const filterOptions: GapFilterOptions = {
  insurances: ["AETNA"],
  groups: ["DMC", "PJP"],
  providers: ["Dr A", "Dr B"],
  providersByGroup: { DMC: ["Dr A"], PJP: ["Dr B"] },
  metricTypes: ["BCS"],
  teamStatuses: [],
};

const ok = (items: Gap[], totalCount = items.length) => ({
  ok: true,
  json: async () => ({ items, totalCount, page: 1, pageSize: 25 }),
});

const fetchMock = vi.fn();
const flush = () => act(async () => {});
const fetchedParams = (call: number) =>
  new URL(String(fetchMock.mock.calls[call][0])).searchParams;

function renderWrapper() {
  return render(
    <GapsTableWrapper
      initialData={[gap("m1")]}
      initialTotalCount={1}
      pageSize={25}
      filterOptions={filterOptions}
    />,
  );
}

describe("GapsTableWrapper", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(useSession).mockReturnValue({
      data: { access_token: "token" },
    } as unknown as ReturnType<typeof useSession>);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows the server-rendered page without fetching it again", async () => {
    renderWrapper();
    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(table().data).toEqual([gap("m1")]);
    expect(table().isLoading).toBe(false);
  });

  it("sends only the filters that are set, from the first page", async () => {
    fetchMock.mockResolvedValue(ok([gap("m2")]));
    renderWrapper();
    act(() => table().onPageChange(2));
    await flush();
    fetchMock.mockClear();

    act(() => table().onFilterChange("metricType", "BCS"));
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const params = fetchedParams(0);
    expect(params.get("metricType")).toBe("BCS");
    expect(params.get("page")).toBe("1");
    expect(params.has("insurance")).toBe(false);
    expect(table().data).toEqual([gap("m2")]);
  });

  it("clears a provider that isn't in the newly picked group", async () => {
    fetchMock.mockResolvedValue(ok([gap("m3")]));
    renderWrapper();

    act(() => table().onFilterChange("providerName", "Dr A"));
    act(() => table().onFilterChange("groupName", "PJP"));
    await flush();

    expect(table().filters.groupName).toBe("PJP");
    expect(table().filters.providerName).toBe("all");
  });

  it("waits for typing to pause, then searches from the first page", async () => {
    fetchMock.mockResolvedValue(ok([gap("m4")]));
    renderWrapper();
    act(() => table().onPageChange(1));
    await flush();
    fetchMock.mockClear();

    act(() => table().onSearchChange("smith"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 1);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(table().searchValue).toBe("smith");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchedParams(0).get("search")).toBe("smith");
    expect(fetchedParams(0).get("page")).toBe("1");
  });

  it("is loading until the response arrives, then drops older responses", async () => {
    let resolveSlow!: (value: unknown) => void;
    fetchMock
      .mockReturnValueOnce(new Promise((r) => (resolveSlow = r)))
      .mockResolvedValueOnce(ok([gap("new")]));
    renderWrapper();

    act(() => table().onFilterChange("insurance", "AETNA"));
    expect(table().isLoading).toBe(true);
    act(() => table().onFilterChange("metricType", "BCS"));
    await flush();
    resolveSlow(ok([gap("stale")]));
    await flush();

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(table().isLoading).toBe(false);
    expect(table().data).toEqual([gap("new")]);
  });

  it("keeps the previous rows and stops loading when a fetch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    renderWrapper();

    act(() => table().onFilterChange("metricType", "BCS"));
    await flush();

    expect(table().isLoading).toBe(false);
    expect(table().data).toEqual([gap("m1")]);
  });
});
