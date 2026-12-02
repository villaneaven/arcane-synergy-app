"use client";

import * as React from "react";
import { flexRender, type Table as TanstackTable } from "@tanstack/react-table";

import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  getCellClassName,
  getHeadClassName,
  isInteractiveTarget,
  type PinOptions,
} from "./table-pinning";

const OPENABLE_ROW_CLASS =
  "group focus-visible:outline-ring cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2";

/**
 * The bordered, scrollable table with sticky header and pinned columns. Shows
 * a spinner while `isLoading`, `emptyMessage` when there are no rows, and,
 * given `onRowOpen`, makes each row open on click or Enter (clicks on the
 * row's own buttons, links and checkboxes are left to them).
 */
export function DataTableGrid<TData>({
  table,
  isLoading = false,
  emptyMessage,
  onRowOpen,
  pinOptions,
}: {
  table: TanstackTable<TData>;
  isLoading?: boolean;
  emptyMessage: React.ReactNode;
  onRowOpen?: (row: TData) => void;
  pinOptions?: PinOptions;
}) {
  const columnCount = table.getVisibleLeafColumns().length;
  const rows = table.getRowModel().rows;

  return (
    <div className="overflow-hidden rounded-md border">
      <Table containerClassName="max-h-[70vh]">
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={getHeadClassName(
                    header.column.id,
                    header.column.columnDef.meta?.pin,
                    pinOptions,
                  )}
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={columnCount} className="h-24 text-center">
                <Spinner className="mx-auto" />
              </TableCell>
            </TableRow>
          ) : rows.length ? (
            rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
                {...(onRowOpen
                  ? {
                      tabIndex: 0,
                      onClick: (e: React.MouseEvent) => {
                        // Ignore clicks from portals (menus, dialogs) and controls.
                        if (!e.currentTarget.contains(e.target as Node)) return;
                        if (isInteractiveTarget(e.target)) return;
                        onRowOpen(row.original);
                      },
                      onKeyDown: (e: React.KeyboardEvent) => {
                        if (e.key === "Enter" && e.target === e.currentTarget) {
                          onRowOpen(row.original);
                        }
                      },
                      className: OPENABLE_ROW_CLASS,
                    }
                  : { className: "group" })}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={getCellClassName(
                      cell.column.id,
                      cell.column.columnDef.meta?.pin,
                      pinOptions,
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={columnCount}
                className="text-muted-foreground h-24 text-center"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
