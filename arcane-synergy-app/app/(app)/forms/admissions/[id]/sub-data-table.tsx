"use client";

import * as React from "react";
import { ListFilter, Search } from "lucide-react";
import {
  ColumnDef,
  RowSelectionState,
  SortingState,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NewTransferDialog } from "@/components/new-transfer-dialog";
import { BulkDeleteButton } from "@/components/data-table/bulk-delete-button";
import { ColumnsMenu } from "@/components/data-table/columns-menu";
import { DataTableGrid } from "@/components/data-table/data-table-grid";
import { useColumnViews } from "@/components/data-table/use-column-views";
import { FACILITY_TYPE_OPTIONS, TYPE_OPTIONS } from "@/lib/admission-options";

import { FilterChip } from "../admissions-filters";
import { TRANSFER_COLUMN_PRESETS } from "./column-presets";
import type { Transfer } from "./columns";
import { TransferQuickView } from "./transfer-quick-view";

const COLUMN_VISIBILITY_STORAGE_KEY = "transfers-table-column-visibility";

/** Text fields the search box looks through. */
function matchesSearch(transfer: Transfer, search: string) {
  const term = search.trim().toLowerCase();
  if (!term) return true;
  return [
    transfer.type,
    transfer.facility,
    transfer.facilityType,
    transfer.dx,
    transfer.notificationSource,
    transfer.dischargeTo,
    transfer.notes,
  ].some((value) => value?.toLowerCase().includes(term));
}

interface DataTableProps<TValue> {
  columns:
    | ColumnDef<Transfer, TValue>[]
    | ((onTransferAdded?: () => void) => ColumnDef<Transfer, TValue>[]);
  data: Transfer[];
  onTransferAdded?: () => void;
  admissionId: string;
}

/**
 * An admission's transfers. Unlike the list pages, every transfer is already
 * loaded, so searching, filtering, sorting and paging happen in the browser.
 */
export function SubDataTable<TValue>({
  columns,
  data,
  onTransferAdded,
  admissionId,
}: DataTableProps<TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [search, setSearch] = React.useState("");
  const [type, setType] = React.useState("all");
  const [facilityType, setFacilityType] = React.useState("all");
  const [quickViewId, setQuickViewId] = React.useState<string | null>(null);

  const columnsWithCallbacks = React.useMemo(
    () => (typeof columns === "function" ? columns(onTransferAdded) : columns),
    [columns, onTransferAdded],
  );

  const { columnVisibility, onColumnVisibilityChange, views } = useColumnViews(
    columnsWithCallbacks,
    COLUMN_VISIBILITY_STORAGE_KEY,
    TRANSFER_COLUMN_PRESETS,
  );

  const filteredData = React.useMemo(
    () =>
      data.filter(
        (transfer) =>
          (type === "all" || transfer.type === type) &&
          (facilityType === "all" || transfer.facilityType === facilityType) &&
          matchesSearch(transfer, search),
      ),
    [data, type, facilityType, search],
  );

  const table = useReactTable({
    data: filteredData,
    columns: columnsWithCallbacks,
    getRowId: (row) => String(row.transferId),
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnVisibilityChange,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
    },
  });

  const selectedRows = table.getSelectedRowModel().rows;

  const selectFilters = [
    {
      key: "type",
      label: "Type",
      allLabel: "All types",
      options: TYPE_OPTIONS,
      value: type,
      onChange: setType,
    },
    {
      key: "facilityType",
      label: "Facility type",
      allLabel: "All facility types",
      options: FACILITY_TYPE_OPTIONS,
      value: facilityType,
      onChange: setFacilityType,
    },
  ];
  const activeSelects = selectFilters.filter((f) => f.value !== "all");

  const quickViewTransfer =
    data.find((transfer) => String(transfer.transferId) === quickViewId) ??
    null;

  return (
    <div>
      <TransferQuickView
        transfer={quickViewTransfer}
        open={quickViewId !== null}
        onOpenChange={(open) => {
          if (!open) setQuickViewId(null);
        }}
        onDataChange={onTransferAdded}
      />
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              placeholder="Search facility, DX, notes…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-8"
              aria-label="Search transfers"
            />
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <ListFilter className="size-4" />
                Filters
                {activeSelects.length > 0 ? (
                  <span className="bg-primary text-primary-foreground ml-0.5 rounded-full px-1.5 text-xs tabular-nums">
                    {activeSelects.length}
                  </span>
                ) : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72">
              <div className="grid gap-3">
                {selectFilters.map((filter) => (
                  <Field key={filter.key}>
                    <FieldLabel htmlFor={`transfers-filter-${filter.key}`}>
                      {filter.label}
                    </FieldLabel>
                    <Select
                      value={filter.value}
                      onValueChange={filter.onChange}
                    >
                      <SelectTrigger
                        id={`transfers-filter-${filter.key}`}
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{filter.allLabel}</SelectItem>
                        {filter.options.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                ))}
                {activeSelects.length > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-self-start"
                    onClick={() =>
                      activeSelects.forEach((f) => f.onChange("all"))
                    }
                  >
                    Reset filters
                  </Button>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>

          <div className="ml-auto flex flex-wrap gap-2">
            <BulkDeleteButton
              selectedIds={selectedRows.map((row) =>
                String(row.original.transferId),
              )}
              resource="transfers"
              noun="transfer"
              description="This will permanently delete the selected transfer(s)."
              onDeleted={() => {
                setRowSelection({});
                onTransferAdded?.();
              }}
            />
            <NewTransferDialog
              onTransferAdded={onTransferAdded}
              admissionId={admissionId}
            />
            <ColumnsMenu table={table} views={views} />
          </div>
        </div>

        {activeSelects.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {activeSelects.map((filter) => (
              <FilterChip
                key={filter.key}
                label={filter.label}
                value={filter.value}
                onRemove={() => filter.onChange("all")}
              />
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => activeSelects.forEach((f) => f.onChange("all"))}
            >
              Clear all
            </Button>
          </div>
        ) : null}
      </div>
      <DataTableGrid
        table={table}
        onRowOpen={(row) => setQuickViewId(String(row.transferId))}
        emptyMessage={
          data.length === 0
            ? "No transfers yet."
            : "No transfers match the filters."
        }
      />
      <div className="flex items-center justify-end space-x-2 py-4">
        <div className="text-muted-foreground flex-1 text-sm">
          {selectedRows.length} of {filteredData.length} row(s) selected.
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
