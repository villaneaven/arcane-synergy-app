import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";

function setup(props: Partial<React.ComponentProps<typeof DataTablePagination>> = {}) {
  const onPageChange = vi.fn();
  const view = render(
    <DataTablePagination
      summary="42 total row(s)"
      pageIndex={1}
      pageCount={5}
      pageSize={10}
      pageSizeOptions={[10, 20]}
      onPageChange={onPageChange}
      onPageSizeChange={() => {}}
      {...props}
    />,
  );
  return { onPageChange, pageBox: screen.getByLabelText("Page number"), ...view };
}

describe("DataTablePagination", () => {
  it("shows the summary and the current page", () => {
    const { pageBox } = setup();

    expect(screen.getByText("42 total row(s)")).toBeInTheDocument();
    expect(pageBox).toHaveValue(2);
    expect(screen.getByText(/of 5/)).toBeInTheDocument();
  });

  it("moves one page with Previous and Next", async () => {
    const { onPageChange } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(onPageChange.mock.calls).toEqual([[0], [2]]);
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = setup({ pageIndex: 0 });
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();

    rerender(
      <DataTablePagination
        summary=""
        pageIndex={4}
        pageCount={5}
        pageSize={10}
        pageSizeOptions={[10]}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("disables paging while loading", () => {
    const { pageBox } = setup({ isLoading: true });

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(pageBox).toBeDisabled();
  });

  it("jumps to a typed page on Enter", async () => {
    const { onPageChange, pageBox } = setup();

    await userEvent.clear(pageBox);
    await userEvent.type(pageBox, "4{Enter}");

    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("clamps a page past the end to the last page", async () => {
    const { onPageChange, pageBox } = setup();

    await userEvent.clear(pageBox);
    await userEvent.type(pageBox, "99{Enter}");

    expect(onPageChange).toHaveBeenCalledWith(4);
    expect(pageBox).toHaveValue(5);
  });

  it("restores the current page for input that isn't a page", async () => {
    const { onPageChange, pageBox } = setup();

    await userEvent.clear(pageBox);
    await userEvent.type(pageBox, "0{Enter}");

    expect(onPageChange).not.toHaveBeenCalled();
    expect(pageBox).toHaveValue(2);
  });

  it("follows page changes made elsewhere", () => {
    const { rerender, pageBox } = setup();

    rerender(
      <DataTablePagination
        summary=""
        pageIndex={3}
        pageCount={5}
        pageSize={10}
        pageSizeOptions={[10]}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
      />,
    );

    expect(pageBox).toHaveValue(4);
  });
});
