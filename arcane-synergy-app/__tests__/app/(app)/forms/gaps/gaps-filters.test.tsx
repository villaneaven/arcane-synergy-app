import * as React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_GAP_FILTERS,
  NO_TEAM_STATUS,
  type GapFilterOptions,
  type GapFilters,
} from "@/app/(app)/forms/gaps/columns";
import { GapsFilters, type GapsFiltersProps } from "@/app/(app)/forms/gaps/gaps-filters";

const filterOptions: GapFilterOptions = {
  insurances: ["AETNA", "HUMANA"],
  groups: ["DMC", "PJP"],
  providers: ["Dr. Adams", "Dr. Baker", "Dr. Cruz"],
  providersByGroup: { DMC: ["Dr. Adams"], PJP: ["Dr. Baker", "Dr. Cruz"] },
  metricTypes: ["A1C", "BP"],
  teamStatuses: ["Called", "Scheduled"],
};

function renderFilters(filters: Partial<GapFilters> = {}, extra: Partial<GapsFiltersProps> = {}) {
  const props: GapsFiltersProps = {
    searchValue: "",
    onSearchChange: vi.fn(),
    filters: { ...DEFAULT_GAP_FILTERS, ...filters },
    filterOptions,
    onFilterChange: vi.fn(),
    ...extra,
  };
  render(<GapsFilters {...props} />);
  return props;
}

const filtersButton = () => screen.getByRole("button", { name: /^Filters/ });

async function openSelect(name: string) {
  await userEvent.click(filtersButton());
  await userEvent.click(screen.getByRole("combobox", { name }));
  return within(screen.getByRole("listbox"))
    .getAllByRole("option")
    .map((o) => o.textContent);
}

describe("GapsFilters", () => {
  it("reports what is typed in the search box", async () => {
    const { onSearchChange } = renderFilters();

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search gaps by member name or member ID" }),
      "7",
    );

    expect(onSearchChange).toHaveBeenCalledWith("7");
  });

  it("shows no chips or count while every filter is at its default", () => {
    renderFilters();

    expect(filtersButton()).toHaveTextContent(/^Filters$/);
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("counts the active filters and shows a chip for each", () => {
    renderFilters({ insurance: "AETNA", metricType: "BP" });

    expect(filtersButton()).toHaveTextContent(/Filters\s*2/);
    expect(screen.getByText("Insurance:").parentElement).toHaveTextContent("Insurance:AETNA");
    expect(screen.getByText("Metric:").parentElement).toHaveTextContent("Metric:BP");
  });

  it("labels the no-status choice as 'No status' on its chip", () => {
    renderFilters({ teamStatus: NO_TEAM_STATUS });

    expect(screen.getByText("Team status:").parentElement).toHaveTextContent(
      "Team status:No status",
    );
  });

  it("sends the filter key with the picked value", async () => {
    const { onFilterChange } = renderFilters();

    await openSelect("Metric");
    await userEvent.click(screen.getByRole("option", { name: "A1C" }));

    expect(onFilterChange).toHaveBeenCalledWith("metricType", "A1C");
  });

  it("offers every provider when no group is chosen", async () => {
    renderFilters();

    expect(await openSelect("Provider")).toEqual([
      "All providers",
      "Dr. Adams",
      "Dr. Baker",
      "Dr. Cruz",
    ]);
  });

  it("offers only the chosen group's providers", async () => {
    renderFilters({ groupName: "PJP" });

    expect(await openSelect("Provider")).toEqual(["All providers", "Dr. Baker", "Dr. Cruz"]);
  });

  it("offers a 'No status' team status after the real ones", async () => {
    renderFilters();

    expect(await openSelect("Team status")).toEqual([
      "All statuses",
      "Called",
      "Scheduled",
      "No status",
    ]);
  });

  it("removes only the filter whose chip is closed", async () => {
    const { onFilterChange } = renderFilters({ insurance: "AETNA", groupName: "DMC" });

    await userEvent.click(screen.getByRole("button", { name: "Remove Group filter" }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(onFilterChange).toHaveBeenCalledWith("groupName", "all");
  });

  it("clears every active filter, and only those, with Clear all", async () => {
    const { onFilterChange } = renderFilters({ insurance: "AETNA", teamStatus: "Called" });

    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect(vi.mocked(onFilterChange).mock.calls).toEqual([
      ["insurance", "all"],
      ["teamStatus", "all"],
    ]);
  });

  it("resets the active filters from inside the popover", async () => {
    const { onFilterChange } = renderFilters({ providerName: "Dr. Cruz" });

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("button", { name: "Reset filters" }));

    expect(vi.mocked(onFilterChange).mock.calls).toEqual([["providerName", "all"]]);
  });
});
