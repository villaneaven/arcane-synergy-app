import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import type { ColumnPreset } from "@/components/data-table/column-presets";
import { useColumnViews } from "@/components/data-table/use-column-views";

type Row = { name: string; mrn: string; notes: string };

const columns: ColumnDef<Row>[] = [
  { id: "select", enableHiding: false },
  { accessorKey: "name" },
  { accessorKey: "mrn" },
  { id: "notes", accessorFn: (row) => row.notes },
];

const presets: ColumnPreset[] = [
  { id: "default", label: "Default", columns: ["name", "mrn"] },
  { id: "all", label: "All columns", columns: "all" },
];

const KEY = "test-column-views";

describe("useColumnViews", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts on the default view, covering only hideable columns", () => {
    const { result } = renderHook(() => useColumnViews(columns, KEY, presets));

    expect(result.current.columnVisibility).toEqual({ name: true, mrn: true, notes: false });
    expect(result.current.views.isActive(presets[0])).toBe(true);
    expect(result.current.views.isActive(presets[1])).toBe(false);
  });

  it("switches views and remembers the choice", () => {
    const { result } = renderHook(() => useColumnViews(columns, KEY, presets));

    act(() => result.current.views.apply(presets[1]));

    expect(result.current.columnVisibility).toEqual({ name: true, mrn: true, notes: true });
    expect(result.current.views.isActive(presets[1])).toBe(true);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ name: true, mrn: true, notes: true });
  });
});
