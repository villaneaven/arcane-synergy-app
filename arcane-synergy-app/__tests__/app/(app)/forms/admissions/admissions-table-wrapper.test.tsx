import * as React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: vi.fn() }));

// The real table and quick view are heavy and not under test; record the
// props the table receives.
const tableProps = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
vi.mock("@/app/(app)/forms/admissions/data-table", () => ({
  DataTable: (props: Record<string, unknown>) => {
    tableProps.current = props;
    return null;
  },
}));
vi.mock("@/app/(app)/forms/admissions/admission-quick-view", () => ({
  AdmissionQuickView: () => null,
}));

import { useSession } from "next-auth/react";
import {
  AdmissionsTableWrapper,
  SEARCH_DEBOUNCE_MS,
} from "@/app/(app)/forms/admissions/admissions-table-wrapper";
import type { Admission } from "@/app/(app)/forms/admissions/columns";

type Props = {
  data: Admission[];
  pageIndex: number;
  isLoading: boolean;
  searchValue: string;
  startDate: Date | undefined;
  endDate: Date | undefined;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onStartDateChange: (date: Date | undefined) => void;
  onEndDateChange: (date: Date | undefined) => void;
  onPageChange: (index: number) => void;
  onAdmissionAdded: () => void;
};
const table = () => tableProps.current as unknown as Props;

const admission = (id: string) => ({ admissionId: id }) as Admission;

const ok = (items: Admission[], totalCount = items.length) => ({
  ok: true,
  json: async () => ({ items, totalCount, page: 1, pageSize: 25 }),
});

const fetchMock = vi.fn();
const flush = () => act(async () => {});
const fetchedParams = (call: number) =>
  new URL(String(fetchMock.mock.calls[call][0])).searchParams;

function renderWrapper() {
  return render(
    <AdmissionsTableWrapper
      initialData={[admission("a1")]}
      initialTotalCount={1}
      pageSize={25}
    />,
  );
}

describe("AdmissionsTableWrapper", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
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
    expect(table().data).toEqual([admission("a1")]);
    expect(table().isLoading).toBe(false);
  });

  it("restores saved filters, including the date range, and fetches once", async () => {
    sessionStorage.setItem(
      "admissions-list-state",
      JSON.stringify({
        pageIndex: 1,
        sorting: [],
        search: "",
        admissionType: "ER",
        group: "all",
        status: "open",
        facilityType: "all",
        startDate: "2026-01-01T05:00:00.000Z",
        endDate: "2026-01-31T05:00:00.000Z",
      }),
    );
    fetchMock.mockResolvedValue(ok([admission("a9")], 30));

    renderWrapper();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const params = fetchedParams(0);
    expect(params.get("page")).toBe("2");
    expect(params.get("admissionType")).toBe("ER");
    expect(params.get("status")).toBe("open");
    expect(params.get("startDate")).toBe("2026-01-01T05:00:00.000Z");
    expect(params.get("endDate")).toBe("2026-01-31T05:00:00.000Z");
    expect(table().startDate).toEqual(new Date("2026-01-01T05:00:00.000Z"));
    expect(table().data).toEqual([admission("a9")]);
  });

  it("sends a picked date range and starts from the first page", async () => {
    fetchMock.mockResolvedValue(ok([admission("a2")]));
    renderWrapper();
    act(() => table().onPageChange(2));
    await flush();
    fetchMock.mockClear();

    const start = new Date("2026-03-01T05:00:00.000Z");
    const end = new Date("2026-03-15T05:00:00.000Z");
    act(() => {
      table().onStartDateChange(start);
      table().onEndDateChange(end);
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchedParams(0).get("startDate")).toBe(start.toISOString());
    expect(fetchedParams(0).get("endDate")).toBe(end.toISOString());
    expect(fetchedParams(0).get("page")).toBe("1");
  });

  it("waits for typing to pause before searching", async () => {
    fetchMock.mockResolvedValue(ok([admission("a3")]));
    renderWrapper();

    act(() => table().onSearchChange("smi"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 1);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchedParams(0).get("search")).toBe("smi");
  });

  it("refetches the current page when an admission changes", async () => {
    fetchMock.mockResolvedValue(ok([admission("a1"), admission("a4")]));
    renderWrapper();

    act(() => table().onAdmissionAdded());
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(table().data).toEqual([admission("a1"), admission("a4")]);
  });

  it("drops a slower response for an older query", async () => {
    let resolveSlow!: (value: unknown) => void;
    fetchMock
      .mockReturnValueOnce(new Promise((r) => (resolveSlow = r)))
      .mockResolvedValueOnce(ok([admission("new")]));
    renderWrapper();

    act(() => table().onStatusChange("open"));
    act(() => table().onStatusChange("closed"));
    await flush();
    resolveSlow(ok([admission("stale")]));
    await flush();

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(table().data).toEqual([admission("new")]);
  });
});
