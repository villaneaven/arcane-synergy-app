"use client";

import {
  ColumnDef,
  OnChangeFn,
  SortingState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

import { ColumnsMenu } from "@/components/data-table/columns-menu";
import { DataTableGrid } from "@/components/data-table/data-table-grid";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { useColumnViews } from "@/components/data-table/use-column-views";

import { GAP_COLUMN_PRESETS } from "./column-presets";
import {
  DEFAULT_GAP_FILTERS,
  Gap,
  GapFilterOptions,
  GapFilters,
  gapKey,
} from "./columns";
import { GapsFilters } from "./gaps-filters";

const COLUMN_VISIBILITY_STORAGE_KEY = "gaps-table-column-visibility";
const PIN_OPTIONS = { noSelectColumn: true };

interface DataTableProps<TValue> {
  columns: ColumnDef<Gap, TValue>[];
  data: Gap[];
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  totalCount: number;
  isLoading?: boolean;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  searchValue: string;
  onSearchChange: (value: string) => void;
  filters: GapFilters;
  filterOptions: GapFilterOptions;
  onFilterChange: (key: keyof GapFilters, value: string) => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions: number[];
}

export function DataTable<TValue>({
  columns,
  data,
  pageIndex,
  pageSize,
  pageCount,
  totalCount,
  isLoading,
  sorting,
  onSortingChange,
  searchValue,
  onSearchChange,
  filters,
  filterOptions,
  onFilterChange,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
}: DataTableProps<TValue>) {
  const { columnVisibility, onColumnVisibilityChange, views } = useColumnViews(
    columns,
    COLUMN_VISIBILITY_STORAGE_KEY,
    GAP_COLUMN_PRESETS,
  );

  const table = useReactTable({
    data,
    columns,
    pageCount,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    getRowId: gapKey,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange,
    onColumnVisibilityChange,
    state: {
      sorting,
      columnVisibility,
      pagination: { pageIndex, pageSize },
    },
  });

  const hasSearchOrFilters =
    searchValue.trim() !== "" ||
    (Object.keys(filters) as (keyof GapFilters)[]).some(
      (key) => filters[key] !== DEFAULT_GAP_FILTERS[key],
    );

  return (
    <div>
      <GapsFilters
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        filters={filters}
        filterOptions={filterOptions}
        onFilterChange={onFilterChange}
        actions={<ColumnsMenu table={table} views={views} />}
      />
      <DataTableGrid
        table={table}
        isLoading={isLoading}
        pinOptions={PIN_OPTIONS}
        emptyMessage={
          hasSearchOrFilters
            ? "No gaps match your search or filters."
            : "No open gaps."
        }
      />
      <DataTablePagination
        summary={`${totalCount} total gap(s)`}
        pageIndex={pageIndex}
        pageCount={pageCount}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        isLoading={isLoading}
      />
    </div>
  );
}
