"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import type { SortingState, Table } from "@tanstack/react-table";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import {
  admissionRows,
  downloadFile,
  exportQueryParams,
  fetchAdmissionsForExport,
  fetchTransfersForExport,
  toCsv,
  toExcelText,
  withTransfers,
  type ExportAdmission,
  type ExportField,
  type ExportFilters,
  type ExportTable,
} from "./export";

const FORMATS = {
  csv: {
    label: "CSV",
    type: "text/csv;charset=utf-8;",
    extension: "csv",
    serialize: toCsv,
  },
  excel: {
    label: "Excel",
    type: "application/vnd.ms-excel;charset=utf-8;",
    extension: "xls",
    serialize: toExcelText,
  },
} as const;

/** The visible columns' export fields; columns without any export their raw value. */
function exportFields<TData>(table: Table<TData>): ExportField<TData>[] {
  return table
    .getAllLeafColumns()
    .filter(
      (column) =>
        column.getIsVisible() &&
        column.id !== "select" &&
        column.id !== "actions",
    )
    .flatMap(
      (column) =>
        column.columnDef.meta?.exportFields ?? [
          {
            header: column.id,
            value: (row: TData) =>
              column.accessorFn ? column.accessorFn(row, 0) : undefined,
          },
        ],
    );
}

/**
 * "Export" for the admissions list: every admission matching the current
 * filters and sort (not just this page), with the visible columns and,
 * optionally, one row per transfer.
 */
export function AdmissionsExportDialog<TData extends ExportAdmission>({
  table,
  filters,
  sorting,
}: {
  table: Table<TData>;
  filters: ExportFilters;
  sorting: SortingState;
}) {
  const { data: session } = useSession();
  const [includeTransfers, setIncludeTransfers] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);

  const buildExport = async (): Promise<ExportTable | null> => {
    const accessToken = (session as { access_token?: string })?.access_token;
    if (!accessToken) {
      throw new Error("Missing access token");
    }

    const fields = exportFields(table);
    if (fields.length === 0) {
      toast.error("No visible columns to export.", { position: "top-center" });
      return null;
    }

    const admissions = await fetchAdmissionsForExport<TData>(
      accessToken,
      exportQueryParams(filters, sorting),
    );
    const base = admissionRows(admissions, fields);
    if (!includeTransfers) return base;

    const transfers = await fetchTransfersForExport(
      accessToken,
      admissions.map((admission) => admission.admissionId),
    );
    return withTransfers(admissions, base, transfers);
  };

  const handleExport = async (format: keyof typeof FORMATS) => {
    const { label, type, extension, serialize } = FORMATS[format];
    setIsExporting(true);
    try {
      const data = await buildExport();
      if (!data) return;

      downloadFile(
        serialize(data),
        type,
        `admissions-${new Date().toISOString().slice(0, 10)}.${extension}`,
      );
      toast.success(`${label} export completed.`, { position: "top-center" });
    } catch (error) {
      console.error(`Error exporting admissions as ${label}:`, error);
      toast.error(`Failed to export ${label}.`, { position: "top-center" });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">Export</Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Export admissions</AlertDialogTitle>
          <AlertDialogDescription>
            Choose a file format to export the current table view.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-3 py-2">
          <Checkbox
            id="include-transfers"
            checked={includeTransfers}
            onCheckedChange={(checked) => setIncludeTransfers(!!checked)}
          />
          <Label htmlFor="include-transfers" className="text-sm">
            Export associated transfers
          </Label>
        </div>
        <AlertDialogAction
          variant="outline"
          onClick={() => handleExport("csv")}
          disabled={isExporting}
        >
          Export CSV
        </AlertDialogAction>
        <AlertDialogAction
          onClick={() => handleExport("excel")}
          disabled={isExporting}
        >
          Export Excel
        </AlertDialogAction>
        <AlertDialogFooter className="pt-6">
          <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
