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

import { NewPatientDialog } from "@/components/new-patient-dialog";
import { BulkDeleteButton } from "@/components/data-table/bulk-delete-button";
import { ColumnsMenu } from "@/components/data-table/columns-menu";
import { DataTableGrid } from "@/components/data-table/data-table-grid";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { useColumnViews } from "@/components/data-table/use-column-views";

import { PATIENT_COLUMN_PRESETS } from "./column-presets";
import { PatientsFilters } from "./patients-filters";

const COLUMN_VISIBILITY_STORAGE_KEY = "patients-table-column-visibility";

interface DataTableProps<TData extends { patientID: string }, TValue> {
  columns: ColumnDef<TData, TValue>[];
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
  group: string;
  onGroupChange: (value: string) => void;
  insurance: string;
  onInsuranceChange: (value: string) => void;
  clinic: string;
  onClinicChange: (value: string) => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions: number[];
  onPatientAdded?: () => void;
}

export function DataTable<TData extends { patientID: string }, TValue>({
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
  group,
  onGroupChange,
  insurance,
  onInsuranceChange,
  clinic,
  onClinicChange,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  onPatientAdded,
}: DataTableProps<TData, TValue>) {
  const router = useRouter();
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const { columnVisibility, onColumnVisibilityChange, views } = useColumnViews(
    columns,
    COLUMN_VISIBILITY_STORAGE_KEY,
    PATIENT_COLUMN_PRESETS,
  );

  const table = useReactTable({
    data,
    columns,
    pageCount,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    getRowId: (row) => row.patientID,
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

  const hasSearchOrFilters =
    searchValue.trim() !== "" ||
    group !== "all" ||
    insurance !== "all" ||
    clinic !== "all";

  return (
    <div>
      <PatientsFilters
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        group={group}
        onGroupChange={onGroupChange}
        insurance={insurance}
        onInsuranceChange={onInsuranceChange}
        clinic={clinic}
        onClinicChange={onClinicChange}
        actions={
          <>
            <BulkDeleteButton
              selectedIds={selectedRows.map((row) => row.original.patientID)}
              resource="patients"
              noun="patient"
              description="This will permanently delete the selected patient(s) and their associated admission(s) and transfer(s)."
              disabled={isLoading}
              onDeleted={() => {
                setRowSelection({});
                onPatientAdded?.();
              }}
            />
            <NewPatientDialog onPatientAdded={onPatientAdded} />
            <ColumnsMenu table={table} views={views} />
          </>
        }
      />
      <DataTableGrid
        table={table}
        isLoading={isLoading}
        onRowOpen={(row) => router.push(`/forms/patients/${row.patientID}`)}
        emptyMessage={
          hasSearchOrFilters
            ? "No patients match your search or filters."
            : "No patients yet."
        }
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
