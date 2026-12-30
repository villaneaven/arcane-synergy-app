import * as React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  PatientsFilters,
  type PatientsFiltersProps,
} from "@/app/(app)/forms/patients/patients-filters";

function renderFilters(overrides: Partial<PatientsFiltersProps> = {}) {
  const props: PatientsFiltersProps = {
    searchValue: "",
    onSearchChange: vi.fn(),
    group: "all",
    onGroupChange: vi.fn(),
    insurance: "all",
    onInsuranceChange: vi.fn(),
    clinic: "all",
    onClinicChange: vi.fn(),
    ...overrides,
  };
  render(<PatientsFilters {...props} />);
  return props;
}

const filtersButton = () => screen.getByRole("button", { name: /^Filters/ });

describe("PatientsFilters", () => {
  it("reports what is typed in the search box", async () => {
    const { onSearchChange } = renderFilters();

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search patients by name or MRN" }),
      "a",
    );

    expect(onSearchChange).toHaveBeenCalledWith("a");
  });

  it("shows no chips or count while every filter is at its default", () => {
    renderFilters();

    expect(filtersButton()).toHaveTextContent(/^Filters$/);
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
  });

  it("counts the active filters and shows a chip for each", () => {
    renderFilters({ group: "DMC", clinic: "EMC" });

    expect(filtersButton()).toHaveTextContent(/Filters\s*2/);
    expect(screen.getByText("Group:").parentElement).toHaveTextContent("Group:DMC");
    expect(screen.getByText("Clinic:").parentElement).toHaveTextContent("Clinic:EMC");
    expect(screen.queryByText("Insurance:")).toBeNull();
  });

  it("removes only the filter whose chip is closed", async () => {
    const props = renderFilters({ group: "DMC", clinic: "EMC" });

    await userEvent.click(screen.getByRole("button", { name: "Remove Clinic filter" }));

    expect(props.onClinicChange).toHaveBeenCalledWith("all");
    expect(props.onGroupChange).not.toHaveBeenCalled();
  });

  it("clears every active filter, and only those, with Clear all", async () => {
    const props = renderFilters({ group: "DMC", insurance: "AETNA" });

    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect(props.onGroupChange).toHaveBeenCalledWith("all");
    expect(props.onInsuranceChange).toHaveBeenCalledWith("all");
    expect(props.onClinicChange).not.toHaveBeenCalled();
  });

  it("picks a filter value from the Filters popover", async () => {
    const { onInsuranceChange } = renderFilters();

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("combobox", { name: "Insurance" }));
    await userEvent.click(screen.getByRole("option", { name: "HUMANA" }));

    expect(onInsuranceChange).toHaveBeenCalledWith("HUMANA");
  });

  it("offers an 'all' choice ahead of the options", async () => {
    renderFilters();

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("combobox", { name: "Group" }));

    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "All groups",
      "DMC",
      "RGVAIMS",
      "PJP",
    ]);
  });

  it("resets the active filters from inside the popover", async () => {
    const props = renderFilters({ insurance: "AETNA" });

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("button", { name: "Reset filters" }));

    expect(props.onInsuranceChange).toHaveBeenCalledWith("all");
    expect(props.onGroupChange).not.toHaveBeenCalled();
  });

  it("renders the actions slot", () => {
    renderFilters({ actions: <button type="button">Add Patient</button> });

    expect(screen.getByRole("button", { name: "Add Patient" })).toBeInTheDocument();
  });
});
