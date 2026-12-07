import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { DataTableGrid } from "@/components/data-table/data-table-grid";

type Row = { id: string; name: string };

const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
  {
    id: "actions",
    cell: ({ row }) => <button type="button">Menu for {row.original.name}</button>,
  },
];

function Grid({
  data,
  ...props
}: { data: Row[] } & Omit<React.ComponentProps<typeof DataTableGrid<Row>>, "table">) {
  const table = useReactTable({
    data,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
  });
  return <DataTableGrid table={table} {...props} />;
}

const rows = [
  { id: "1", name: "Ada" },
  { id: "2", name: "Grace" },
];

describe("DataTableGrid", () => {
  it("renders headers and rows", () => {
    render(<Grid data={rows} emptyMessage="Nothing" />);

    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Ada" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Grace" })).toBeInTheDocument();
  });

  it("shows the empty message when there are no rows", () => {
    render(<Grid data={[]} emptyMessage="No patients yet." />);

    expect(screen.getByRole("cell", { name: "No patients yet." })).toBeInTheDocument();
  });

  it("shows a spinner instead of rows while loading", () => {
    render(<Grid data={rows} isLoading emptyMessage="Nothing" />);

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.queryByText("Ada")).not.toBeInTheDocument();
  });

  it("opens a row on click and on Enter", async () => {
    const onRowOpen = vi.fn();
    render(<Grid data={rows} emptyMessage="Nothing" onRowOpen={onRowOpen} />);

    await userEvent.click(screen.getByRole("cell", { name: "Ada" }));
    const graceRow = screen.getByRole("cell", { name: "Grace" }).closest("tr")!;
    graceRow.focus();
    fireEvent.keyDown(graceRow, { key: "Enter" });

    expect(onRowOpen.mock.calls).toEqual([[rows[0]], [rows[1]]]);
  });

  it("leaves clicks on a row's own controls to them", async () => {
    const onRowOpen = vi.fn();
    render(<Grid data={rows} emptyMessage="Nothing" onRowOpen={onRowOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Menu for Ada" }));

    expect(onRowOpen).not.toHaveBeenCalled();
  });

  it("doesn't make rows focusable when they can't be opened", () => {
    render(<Grid data={rows} emptyMessage="Nothing" />);

    const row = screen.getByRole("cell", { name: "Ada" }).closest("tr")!;
    expect(row).not.toHaveAttribute("tabindex");
  });
});
