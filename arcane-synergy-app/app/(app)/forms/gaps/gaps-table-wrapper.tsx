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
import {
  DEFAULT_GAP_FILTERS,
  Gap,
  GapFilterOptions,
  GapFilters,
  GapStatusUpdate,
  createColumns,
  gapKey,
  providersForGroup,
} from "./columns";
import { PAGE_SIZE_COOKIE, PAGE_SIZE_OPTIONS } from "./page-size";
import { API_BASE_URL } from "@/lib/api";

interface GapsTableWrapperProps {
  initialData: Gap[];
  initialTotalCount: number;
  pageSize: number;
  filterOptions: GapFilterOptions;
}

interface GapsResponse {
  items: Gap[];
  totalCount: number;
  page: number;
  pageSize: number;
}

interface ListQuery {
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  search: string;
  filters: GapFilters;
}

export const SEARCH_DEBOUNCE_MS = 400;

function buildParams(query: ListQuery) {
  const params = new URLSearchParams({
    page: String(query.pageIndex + 1),
    pageSize: String(query.pageSize),
  });
  if (query.search.trim()) params.set("search", query.search.trim());
  for (const [key, value] of Object.entries(query.filters)) {
    if (value !== "all") params.set(key, value);
  }
  if (query.sorting[0]) {
    params.set("sortBy", query.sorting[0].id);
    params.set("sortDir", query.sorting[0].desc ? "desc" : "asc");
  }
  return params;
}

export function GapsTableWrapper({
  initialData,
  initialTotalCount,
  pageSize: initialPageSize,
  filterOptions,
}: GapsTableWrapperProps) {
  const { data: session } = useSession();
  const accessToken = (session as { access_token?: string } | null)
    ?.access_token;
  const [data, setData] = useState<Gap[]>(initialData);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<GapFilters>(DEFAULT_GAP_FILTERS);

  const query: ListQuery = {
    pageIndex,
    pageSize,
    sorting,
    search: debouncedSearch,
    filters,
  };
  const queryKey = JSON.stringify(query);

  const [initialQueryKey] = useState(queryKey);
  const [loadedKey, setLoadedKey] = useState(queryKey);
  const isLoading = queryKey !== loadedKey;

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

    const currentQuery = JSON.parse(queryKey) as ListQuery;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/gaps?${buildParams(currentQuery).toString()}`,
          {
            cache: "no-store",
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
          },
        );
        if (!res.ok) throw new Error("Failed to fetch gaps");

        const result: GapsResponse = await res.json();
        if (controller.signal.aborted) return;

        // The page emptied (e.g. a filter or status change); step back.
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
        console.error("Error fetching gaps:", error);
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

  const handleFilterChange = useCallback(
    (key: keyof GapFilters, value: string) => {
      setFilters((old) => {
        const next = { ...old, [key]: value };
        if (
          key === "groupName" &&
          next.providerName !== "all" &&
          !providersForGroup(filterOptions, value).includes(next.providerName)
        ) {
          next.providerName = "all";
        }
        return next;
      });
      setPageIndex(0);
    },
    [filterOptions],
  );

  const handlePageSizeChange = useCallback((newPageSize: number) => {
    setPageSize(newPageSize);
    setPageIndex(0);
    document.cookie = `${PAGE_SIZE_COOKIE}=${newPageSize}; path=/; max-age=31536000; SameSite=Lax`;
  }, []);

  const handleStatusSaved = useCallback((gap: Gap, update: GapStatusUpdate) => {
    const key = gapKey(gap);
    setData((rows) =>
      rows.map((row) => (gapKey(row) === key ? { ...row, ...update } : row)),
    );
  }, []);

  const columns = useMemo(
    () => createColumns(handleStatusSaved),
    [handleStatusSaved],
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
      filters={filters}
      filterOptions={filterOptions}
      onFilterChange={handleFilterChange}
      onPageChange={setPageIndex}
      onPageSizeChange={handlePageSizeChange}
      pageSizeOptions={PAGE_SIZE_OPTIONS}
    />
  );
}
