"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ColumnDef,
  OnChangeFn,
  RowSelectionState,
  SortingState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

import { NewAdmissionDialog } from "@/components/new-admission-dialog";
import { BulkDeleteButton } from "@/components/data-table/bulk-delete-button";
import { ColumnsMenu } from "@/components/data-table/columns-menu";
import { DataTableGrid } from "@/components/data-table/data-table-grid";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { useColumnViews } from "@/components/data-table/use-column-views";

import { AdmissionsFilters } from "./admissions-filters";
import { ADMISSION_COLUMN_PRESETS } from "./column-presets";
import { AdmissionsExportDialog } from "./export-dialog";
import type { ExportAdmission } from "./export";

const COLUMN_VISIBILITY_STORAGE_KEY = "admissions-table-column-visibility";

interface DataTableProps<TData extends ExportAdmission, TValue> {
  columns:
    | ColumnDef<TData, TValue>[]
    | ((onAdmissionAdded?: () => void) => ColumnDef<TData, TValue>[]);
  data: TData[];
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  totalCount: number;
  isLoading?: boolean;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions: number[];
  onAdmissionAdded?: () => void;
  admissionType: string;
  onAdmissionTypeChange: (value: string) => void;
  group: string;
  onGroupChange: (value: string) => void;
  status: string;
  onStatusChange: (value: string) => void;
  facilityType: string;
  onFacilityTypeChange: (value: string) => void;
  startDate?: Date;
  onStartDateChange: (date: Date | undefined) => void;
  endDate?: Date;
  onEndDateChange: (date: Date | undefined) => void;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData extends ExportAdmission, TValue>({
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
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  onAdmissionAdded,
  admissionType,
  onAdmissionTypeChange,
  group,
  onGroupChange,
  status,
  onStatusChange,
  facilityType,
  onFacilityTypeChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  onRowClick,
}: DataTableProps<TData, TValue>) {
  const router = useRouter();
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const columnsWithCallbacks = React.useMemo(
    () => (typeof columns === "function" ? columns(onAdmissionAdded) : columns),
    [columns, onAdmissionAdded],
  );

  const { columnVisibility, onColumnVisibilityChange, views } = useColumnViews(
    columnsWithCallbacks,
    COLUMN_VISIBILITY_STORAGE_KEY,
    ADMISSION_COLUMN_PRESETS,
  );

  const table = useReactTable({
    data,
    columns: columnsWithCallbacks,
    pageCount,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    getRowId: (row) => row.admissionId,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange,
    onColumnVisibilityChange,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      pagination: { pageIndex, pageSize },
    },
  });

  const selectedRows = table.getSelectedRowModel().rows;

  return (
    <div>
      <AdmissionsFilters
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        admissionType={admissionType}
        onAdmissionTypeChange={onAdmissionTypeChange}
        group={group}
        onGroupChange={onGroupChange}
        status={status}
        onStatusChange={onStatusChange}
        facilityType={facilityType}
        onFacilityTypeChange={onFacilityTypeChange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(start, end) => {
          onStartDateChange(start);
          onEndDateChange(end);
        }}
        actions={
          <>
            <AdmissionsExportDialog
              table={table}
              sorting={sorting}
              filters={{
                search: searchValue,
                admissionType,
                group,
                status,
                facilityType,
                startDate,
                endDate,
              }}
            />
            <BulkDeleteButton
              selectedIds={selectedRows.map((row) => row.original.admissionId)}
              resource="admissions"
              noun="admission"
              description="This will permanently delete the selected admission(s) and their associated transfer(s)."
              disabled={isLoading}
              onDeleted={() => {
                setRowSelection({});
                onAdmissionAdded?.();
              }}
            />
            <NewAdmissionDialog onAdmissionAdded={onAdmissionAdded} />
            <ColumnsMenu table={table} views={views} />
          </>
        }
      />
      <DataTableGrid
        table={table}
        isLoading={isLoading}
        onRowOpen={(row) =>
          onRowClick
            ? onRowClick(row)
            : router.push(`/forms/admissions/${row.admissionId}`)
        }
        emptyMessage="No results."
      />
      <DataTablePagination
        summary={`${selectedRows.length} of ${table.getRowModel().rows.length} row(s) selected. ${totalCount} total row(s)`}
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
