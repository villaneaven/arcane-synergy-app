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
import { Patient, createColumns } from "./columns";
import {
  PAGE_SIZE_COOKIES,
  PAGE_SIZE_OPTIONS,
  savePageSize,
} from "@/components/data-table/page-size";
import { API_BASE_URL } from "@/lib/api";
import { useHydrated } from "@/hooks/use-hydrated";

interface PatientsTableWrapperProps {
  initialData: Patient[];
  initialTotalCount: number;
  pageSize: number;
}

interface PatientsResponse {
  items: Patient[];
  totalCount: number;
  page: number;
  pageSize: number;
}

interface ListQuery {
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  search: string;
  group: string;
  insurance: string;
  clinic: string;
}

export const SEARCH_DEBOUNCE_MS = 400;

/*
Persisted per browser tab so returning from a patient's page (browser Back)
restores the page, search, filters and sort.
*/
const LIST_STATE_STORAGE_KEY = "patients-list-state";

type SavedListState = Omit<ListQuery, "pageSize">;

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
    state.group === "all" &&
    state.insurance === "all" &&
    state.clinic === "all"
  );
}

function buildParams(query: ListQuery) {
  const params = new URLSearchParams({
    page: String(query.pageIndex + 1),
    pageSize: String(query.pageSize),
  });
  if (query.search.trim()) params.set("search", query.search.trim());
  if (query.group !== "all") params.set("group", query.group);
  if (query.insurance !== "all") params.set("insurance", query.insurance);
  if (query.clinic !== "all") params.set("clinic", query.clinic);
  if (query.sorting[0]) {
    params.set("sortBy", query.sorting[0].id);
    params.set("sortDir", query.sorting[0].desc ? "desc" : "asc");
  }
  return params;
}

export function PatientsTableWrapper({
  initialData,
  initialTotalCount,
  pageSize: initialPageSize,
}: PatientsTableWrapperProps) {
  const { data: session } = useSession();
  const accessToken = (session as { access_token?: string } | null)
    ?.access_token;
  const [data, setData] = useState<Patient[]>(initialData);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [insurance, setInsurance] = useState("all");
  const [clinic, setClinic] = useState("all");
  // Bumped to refetch the current page, e.g. after a patient is added.
  const [refreshCount, setRefreshCount] = useState(0);

  const query: ListQuery = {
    pageIndex,
    pageSize,
    sorting,
    search: debouncedSearch,
    group,
    insurance,
    clinic,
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
      setGroup(saved.group ?? "all");
      setInsurance(saved.insurance ?? "all");
      setClinic(saved.clinic ?? "all");
    }
  }

  useEffect(() => {
    if (!restored) return;
    writeSavedListState({
      pageIndex,
      sorting,
      search,
      group,
      insurance,
      clinic,
    });
  }, [restored, pageIndex, sorting, search, group, insurance, clinic]);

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
          `${API_BASE_URL}/api/patients?${buildParams(currentQuery).toString()}`,
          {
            cache: "no-store",
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
          },
        );
        if (!res.ok) throw new Error("Failed to fetch patients");

        const result: PatientsResponse = await res.json();
        if (controller.signal.aborted) return;

        // The page emptied (e.g. its last patient was removed); step back.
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
        console.error("Error fetching patients:", error);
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

  const withPageReset =
    (setter: (value: string) => void) => (value: string) => {
      setter(value);
      setPageIndex(0);
    };

  const handlePageSizeChange = useCallback((newPageSize: number) => {
    setPageSize(newPageSize);
    setPageIndex(0);
    savePageSize(PAGE_SIZE_COOKIES.patients, newPageSize);
  }, []);

  const handlePatientAdded = useCallback(() => {
    setRefreshCount((n) => n + 1);
  }, []);

  const columns = useMemo(
    () => createColumns(handlePatientAdded),
    [handlePatientAdded],
  );
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <DataTable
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
      group={group}
      onGroupChange={withPageReset(setGroup)}
      insurance={insurance}
      onInsuranceChange={withPageReset(setInsurance)}
      clinic={clinic}
      onClinicChange={withPageReset(setClinic)}
      onPageChange={setPageIndex}
      onPageSizeChange={handlePageSizeChange}
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      onPatientAdded={handlePatientAdded}
    />
  );
}
