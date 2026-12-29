import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SearchInput } from "@/components/data-table/search-input";

function ControlledSearch({ initial = "" }: { initial?: string }) {
  const [value, setValue] = React.useState(initial);
  return (
    <SearchInput
      value={value}
      onChange={setValue}
      placeholder="Search…"
      aria-label="Search things"
    />
  );
}

describe("SearchInput", () => {
  it("shows the clear button only once something is typed", async () => {
    const user = userEvent.setup();
    render(<ControlledSearch />);

    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();

    await user.type(screen.getByLabelText("Search things"), "smith");

    expect(screen.getByRole("button", { name: "Clear search" })).toBeTruthy();
  });

  it("empties the box, hides the button and puts focus back in the box", async () => {
    const user = userEvent.setup();
    render(<ControlledSearch initial="smith" />);
    const box = screen.getByLabelText("Search things") as HTMLInputElement;

    await user.click(screen.getByRole("button", { name: "Clear search" }));

    expect(box.value).toBe("");
    expect(document.activeElement).toBe(box);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });
});
