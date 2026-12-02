"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Footer for a server-paged table: a summary on the left, then rows per page,
 * a page number box and Previous/Next. The box takes any number and clamps it
 * to the pages that exist when it loses focus or on Enter.
 */
export function DataTablePagination({
  summary,
  pageIndex,
  pageCount,
  pageSize,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
  isLoading = false,
}: {
  summary: React.ReactNode;
  pageIndex: number;
  pageCount: number;
  pageSize: number;
  pageSizeOptions: number[];
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  isLoading?: boolean;
}) {
  const rowsPerPageId = React.useId();
  const [pageInput, setPageInput] = React.useState(String(pageIndex + 1));
  const [shownPageIndex, setShownPageIndex] = React.useState(pageIndex);

  // Follow page changes made elsewhere (Previous/Next, a new search).
  if (shownPageIndex !== pageIndex) {
    setShownPageIndex(pageIndex);
    setPageInput(String(pageIndex + 1));
  }

  const commitPageInput = () => {
    const parsed = Number(pageInput);
    if (Number.isFinite(parsed) && parsed >= 1) {
      const clamped = Math.min(Math.trunc(parsed), pageCount);
      setPageInput(String(clamped));
      if (clamped !== pageIndex + 1) {
        onPageChange(clamped - 1);
      }
    } else {
      setPageInput(String(pageIndex + 1));
    }
  };

  return (
    <div className="flex items-center justify-end space-x-2 py-4">
      <div className="text-muted-foreground flex-1 text-sm">{summary}</div>
      <div className="hidden items-center gap-2 lg:flex">
        <Label htmlFor={rowsPerPageId} className="text-sm font-medium">
          Rows per page
        </Label>
        <Select
          value={`${pageSize}`}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        >
          <SelectTrigger size="sm" className="w-20" id={rowsPerPageId}>
            <SelectValue placeholder={pageSize} />
          </SelectTrigger>
          <SelectContent side="top">
            {pageSizeOptions.map((option) => (
              <SelectItem key={option} value={`${option}`}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
        Page
        <Input
          type="number"
          min={1}
          max={pageCount}
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onBlur={commitPageInput}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          disabled={isLoading}
          aria-label="Page number"
          className="h-8 w-14 text-center"
        />
        of {pageCount}
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(pageIndex - 1)}
        disabled={pageIndex <= 0 || isLoading}
      >
        Previous
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(pageIndex + 1)}
        disabled={pageIndex + 1 >= pageCount || isLoading}
      >
        Next
      </Button>
    </div>
  );
}
