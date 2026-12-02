import * as React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: vi.fn() }));

// The real table is heavy and not under test; record the props it receives.
const tableProps = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
vi.mock("@/app/(app)/forms/patients/data-table", () => ({
  DataTable: (props: Record<string, unknown>) => {
    tableProps.current = props;
    return null;
  },
}));

import { useSession } from "next-auth/react";
import {
  PatientsTableWrapper,
  SEARCH_DEBOUNCE_MS,
} from "@/app/(app)/forms/patients/patients-table-wrapper";
import type { Patient } from "@/app/(app)/forms/patients/columns";

type Props = {
  data: Patient[];
  pageIndex: number;
  isLoading: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onGroupChange: (value: string) => void;
  onPageChange: (index: number) => void;
  onPatientAdded: () => void;
};
const table = () => tableProps.current as unknown as Props;

const patient = (id: string) => ({ patientID: id, fullName: `Patient ${id}` }) as Patient;

const ok = (items: Patient[], totalCount = items.length) => ({
  ok: true,
  json: async () => ({ items, totalCount, page: 1, pageSize: 25 }),
});

/** A response the test resolves by hand, to control timing. */
const deferred = () => {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};

const fetchedParams = (call: number) =>
  new URL(String(fetchMock.mock.calls[call][0])).searchParams;

const fetchMock = vi.fn();
const flush = () => act(async () => {});

function renderWrapper() {
  return render(
    <PatientsTableWrapper
      initialData={[patient("1")]}
      initialTotalCount={1}
      pageSize={25}
    />,
  );
}

describe("PatientsTableWrapper", () => {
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
    expect(table().data).toEqual([patient("1")]);
    expect(table().isLoading).toBe(false);
  });

  it("restores saved list state and fetches it once", async () => {
    sessionStorage.setItem(
      "patients-list-state",
      JSON.stringify({
        pageIndex: 2,
        sorting: [{ id: "fullName", desc: true }],
        search: "ada",
        group: "DMC",
        insurance: "all",
        clinic: "all",
      }),
    );
    fetchMock.mockResolvedValue(ok([patient("9")], 60));

    renderWrapper();
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const params = fetchedParams(0);
    expect(params.get("page")).toBe("3");
    expect(params.get("search")).toBe("ada");
    expect(params.get("group")).toBe("DMC");
    expect(params.get("sortBy")).toBe("fullName");
    expect(params.get("sortDir")).toBe("desc");
    expect(table().searchValue).toBe("ada");
    expect(table().data).toEqual([patient("9")]);
  });

  it("waits for typing to pause, then searches from the first page", async () => {
    fetchMock.mockResolvedValue(ok([patient("2")]));
    renderWrapper();
    act(() => table().onPageChange(3));
    await flush();
    fetchMock.mockClear();

    act(() => table().onSearchChange("ad"));
    act(() => table().onSearchChange("ada"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 1);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(table().searchValue).toBe("ada");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchedParams(0).get("search")).toBe("ada");
    expect(fetchedParams(0).get("page")).toBe("1");
    expect(table().pageIndex).toBe(0);
  });

  it("is loading until the response for the current query arrives", async () => {
    const pending = deferred();
    fetchMock.mockReturnValue(pending.promise);
    renderWrapper();

    act(() => table().onGroupChange("DMC"));
    expect(table().isLoading).toBe(true);

    pending.resolve(ok([patient("3")]));
    await flush();
    expect(table().isLoading).toBe(false);
    expect(table().data).toEqual([patient("3")]);
  });

  it("drops a slower response for an older query", async () => {
    const slow = deferred();
    fetchMock
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(ok([patient("new")]));
    renderWrapper();

    act(() => table().onGroupChange("DMC"));
    act(() => table().onGroupChange("PJP"));
    await flush();
    slow.resolve(ok([patient("stale")]));
    await flush();

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(table().data).toEqual([patient("new")]);
  });

  it("refetches the current page when a patient is added", async () => {
    fetchMock.mockResolvedValue(ok([patient("1"), patient("2")]));
    renderWrapper();

    act(() => table().onPatientAdded());
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(table().data).toEqual([patient("1"), patient("2")]);
  });

  it("steps back a page when the current page comes back empty", async () => {
    fetchMock
      .mockResolvedValueOnce(ok([], 25))
      .mockResolvedValueOnce(ok([patient("25")], 25));
    renderWrapper();

    act(() => table().onPageChange(1));
    await flush();
    await flush();

    expect(fetchedParams(1).get("page")).toBe("1");
    expect(table().pageIndex).toBe(0);
    expect(table().data).toEqual([patient("25")]);
  });

  it("keeps the previous rows and stops loading when a fetch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    renderWrapper();

    act(() => table().onGroupChange("DMC"));
    await flush();

    expect(table().isLoading).toBe(false);
    expect(table().data).toEqual([patient("1")]);
  });

  it("waits for a session token before fetching a changed query", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
    } as unknown as ReturnType<typeof useSession>);
    fetchMock.mockResolvedValue(ok([patient("4")]));
    const { rerender } = renderWrapper();

    act(() => table().onGroupChange("DMC"));
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    vi.mocked(useSession).mockReturnValue({
      data: { access_token: "token" },
    } as unknown as ReturnType<typeof useSession>);
    rerender(
      <PatientsTableWrapper initialData={[patient("1")]} initialTotalCount={1} pageSize={25} />,
    );
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(table().data).toEqual([patient("4")]);
  });

  it("saves the list state for the next visit", async () => {
    fetchMock.mockResolvedValue(ok([patient("5")]));
    renderWrapper();

    act(() => table().onGroupChange("DMC"));
    await flush();

    expect(JSON.parse(sessionStorage.getItem("patients-list-state")!)).toMatchObject({
      group: "DMC",
      pageIndex: 0,
    });
  });
});
