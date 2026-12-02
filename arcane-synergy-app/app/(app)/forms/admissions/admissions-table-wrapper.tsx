"use client";

import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { useSession } from "next-auth/react";
import type { SortingState } from "@tanstack/react-table";
import { DataTable } from "./data-table";
import { AdmissionQuickView } from "./admission-quick-view";
import { Admission, createColumns } from "./columns";
import {
  PAGE_SIZE_COOKIES,
  PAGE_SIZE_OPTIONS,
  savePageSize,
} from "@/components/data-table/page-size";
import { API_BASE_URL } from "@/lib/api";
import { useHydrated } from "@/hooks/use-hydrated";

interface AdmissionsTableWrapperProps {
  initialData: Admission[];
  initialTotalCount: number;
  pageSize: number;
}

interface AdmissionsResponse {
  items: Admission[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export const SEARCH_DEBOUNCE_MS = 400;

/*
Persisted per browser tab so returning from an admission's transfers page (via the back link or browser Back) restores the page, filters and sort.
*/
const LIST_STATE_STORAGE_KEY = "admissions-list-state";

interface SavedListState {
  pageIndex: number;
  sorting: SortingState;
  search: string;
  admissionType: string;
  group: string;
  status: string;
  facilityType: string;
  startDate: string | null;
  endDate: string | null;
}

type ListQuery = SavedListState & { pageSize: number };

function readSavedListState(): SavedListState | null {
  try {
    const raw = sessionStorage.getItem(LIST_STATE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedListState) : null;
  } catch {
    return null;
  }
}

function writeSavedListState(state: SavedListState) {
  try {
    sessionStorage.setItem(LIST_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode, quota); state just won't persist.
  }
}

function isDefaultListState(state: SavedListState) {
  return (
    state.pageIndex === 0 &&
    state.sorting.length === 0 &&
    state.search === "" &&
    state.admissionType === "all" &&
    state.group === "all" &&
    state.status === "all" &&
    state.facilityType === "all" &&
    state.startDate === null &&
    state.endDate === null
  );
}

function buildParams(query: ListQuery) {
  const params = new URLSearchParams({
    page: String(query.pageIndex + 1),
    pageSize: String(query.pageSize),
  });
  if (query.search.trim()) params.set("search", query.search.trim());
  if (query.admissionType !== "all")
    params.set("admissionType", query.admissionType);
  if (query.group !== "all") params.set("group", query.group);
  if (query.status !== "all") params.set("status", query.status);
  if (query.facilityType !== "all")
    params.set("facilityType", query.facilityType);
  if (query.startDate) params.set("startDate", query.startDate);
  if (query.endDate) params.set("endDate", query.endDate);
  if (query.sorting[0]) {
    params.set("sortBy", query.sorting[0].id);
    params.set("sortDir", query.sorting[0].desc ? "desc" : "asc");
  }
  return params;
}

export function AdmissionsTableWrapper({
  initialData,
  initialTotalCount,
  pageSize: initialPageSize,
}: AdmissionsTableWrapperProps) {
  const { data: session } = useSession();
  const accessToken = (session as { access_token?: string } | null)
    ?.access_token;
  const [data, setData] = useState<Admission[]>(initialData);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [admissionType, setAdmissionType] = useState("all");
  const [group, setGroup] = useState("all");
  const [status, setStatus] = useState("all");
  const [facilityType, setFacilityType] = useState("all");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [refreshCount, setRefreshCount] = useState(0);

  const startDateIso = startDate ? startDate.toISOString() : null;
  const endDateIso = endDate ? endDate.toISOString() : null;

  const query: ListQuery = {
    pageIndex,
    pageSize,
    sorting,
    search: debouncedSearch,
    admissionType,
    group,
    status,
    facilityType,
    startDate: startDateIso,
    endDate: endDateIso,
  };
  const queryKey = JSON.stringify([query, refreshCount]);

  const [initialQueryKey] = useState(queryKey);
  const [loadedKey, setLoadedKey] = useState(queryKey);
  const isLoading = queryKey !== loadedKey;

  const hydrated = useHydrated();
  const [restored, setRestored] = useState(false);
  if (hydrated && !restored) {
    setRestored(true);
    const saved = readSavedListState();
    if (saved && !isDefaultListState(saved)) {
      setPageIndex(saved.pageIndex);
      setSorting(saved.sorting);
      setSearch(saved.search);
      setDebouncedSearch(saved.search);
      setAdmissionType(saved.admissionType);
      setGroup(saved.group);
      setStatus(saved.status);
      setFacilityType(saved.facilityType);
      setStartDate(saved.startDate ? new Date(saved.startDate) : undefined);
      setEndDate(saved.endDate ? new Date(saved.endDate) : undefined);
    }
  }

  useEffect(() => {
    if (!restored) return;
    writeSavedListState({
      pageIndex,
      sorting,
      search,
      admissionType,
      group,
      status,
      facilityType,
      startDate: startDateIso,
      endDate: endDateIso,
    });
  }, [
    restored,
    pageIndex,
    sorting,
    search,
    admissionType,
    group,
    status,
    facilityType,
    startDateIso,
    endDateIso,
  ]);

  // Typing only updates `search`; the fetch waits until typing pauses, then
  // starts again from the first page.
  useEffect(() => {
    if (search === debouncedSearch) return;
    const timeout = setTimeout(() => {
      setDebouncedSearch(search);
      setPageIndex(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search, debouncedSearch]);

  const hasFetched = useRef(false);

  useEffect(() => {
    if (!hasFetched.current && queryKey === initialQueryKey) return;
    if (!accessToken) return;
    hasFetched.current = true;

    const [currentQuery] = JSON.parse(queryKey) as [ListQuery, number];
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/admissions?${buildParams(currentQuery).toString()}`,
          {
            cache: "no-store",
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
          },
        );
        if (!res.ok) throw new Error("Failed to fetch admissions");

        const result: AdmissionsResponse = await res.json();
        if (controller.signal.aborted) return;

        // The page emptied (e.g. its last admission was removed); step back.
        if (result.items.length === 0 && currentQuery.pageIndex > 0) {
          setPageIndex(currentQuery.pageIndex - 1);
          return;
        }

        setData(result.items);
        setTotalCount(result.totalCount);
        setLoadedKey(queryKey);
      } catch (error) {
        // Aborted means a newer query replaced this one.
        if (controller.signal.aborted) return;
        console.error("Error fetching admissions:", error);
        // Keep the previous rows, but stop showing the loading state.
        setLoadedKey(queryKey);
      }
    })();

    return () => controller.abort();
  }, [queryKey, initialQueryKey, accessToken]);

  const handleSortingChange = useCallback(
    (updaterOrValue: SortingState | ((old: SortingState) => SortingState)) => {
      setSorting((old) =>
        typeof updaterOrValue === "function"
          ? updaterOrValue(old)
          : updaterOrValue,
      );
      setPageIndex(0);
    },
    [],
  );

  const handleAdmissionTypeChange = useCallback((value: string) => {
    setAdmissionType(value);
    setPageIndex(0);
  }, []);

  const handleGroupChange = useCallback((value: string) => {
    setGroup(value);
    setPageIndex(0);
  }, []);

  const handleStatusChange = useCallback((value: string) => {
    setStatus(value);
    setPageIndex(0);
  }, []);

  const handleFacilityTypeChange = useCallback((value: string) => {
    setFacilityType(value);
    setPageIndex(0);
  }, []);

  const handleStartDateChange = useCallback((date: Date | undefined) => {
    setStartDate(date);
    setPageIndex(0);
  }, []);

  const handleEndDateChange = useCallback((date: Date | undefined) => {
    setEndDate(date);
    setPageIndex(0);
  }, []);

  const handlePageSizeChange = useCallback((newPageSize: number) => {
    setPageSize(newPageSize);
    setPageIndex(0);
    savePageSize(PAGE_SIZE_COOKIES.admissions, newPageSize);
  }, []);

  const handleAdmissionAdded = useCallback(() => {
    setRefreshCount((n) => n + 1);
  }, []);

  const columns = useMemo(
    () => createColumns(handleAdmissionAdded),
    [handleAdmissionAdded],
  );
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));

  const [quickViewId, setQuickViewId] = useState<string | null>(null);
  const quickViewAdmission =
    data.find((admission) => admission.admissionId === quickViewId) ?? null;

  return (
    <>
      <AdmissionQuickView
        admission={quickViewAdmission}
        open={quickViewId !== null}
        onOpenChange={(open) => {
          if (!open) setQuickViewId(null);
        }}
        onDataChange={handleAdmissionAdded}
      />
      <DataTable
        onRowClick={(admission) => setQuickViewId(admission.admissionId)}
        columns={columns}
        data={data}
        pageIndex={pageIndex}
        pageSize={pageSize}
        pageCount={pageCount}
        totalCount={totalCount}
        isLoading={isLoading}
        sorting={sorting}
        onSortingChange={handleSortingChange}
        searchValue={search}
        onSearchChange={setSearch}
        onPageChange={setPageIndex}
        onPageSizeChange={handlePageSizeChange}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onAdmissionAdded={handleAdmissionAdded}
        admissionType={admissionType}
        onAdmissionTypeChange={handleAdmissionTypeChange}
        group={group}
        onGroupChange={handleGroupChange}
        status={status}
        onStatusChange={handleStatusChange}
        facilityType={facilityType}
        onFacilityTypeChange={handleFacilityTypeChange}
        startDate={startDate}
        onStartDateChange={handleStartDateChange}
        endDate={endDate}
        onEndDateChange={handleEndDateChange}
      />
    </>
  );
}
