import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AdmissionsFilters,
  type AdmissionsFiltersProps,
} from "@/app/(app)/forms/admissions/admissions-filters";

function renderFilters(overrides: Partial<AdmissionsFiltersProps> = {}) {
  const props: AdmissionsFiltersProps = {
    searchValue: "",
    onSearchChange: vi.fn(),
    admissionType: "all",
    onAdmissionTypeChange: vi.fn(),
    group: "all",
    onGroupChange: vi.fn(),
    status: "all",
    onStatusChange: vi.fn(),
    facilityType: "all",
    onFacilityTypeChange: vi.fn(),
    onDateRangeChange: vi.fn(),
    ...overrides,
  };
  render(<AdmissionsFilters {...props} />);
  return props;
}

const filtersButton = () => screen.getByRole("button", { name: /^Filters/ });
const dateButton = () => screen.getByRole("button", { name: /^Admitted:/ });
/** A filter chip, found through its remove button (the date button also says "Admitted:"). */
const chip = (label: string) =>
  screen.getByRole("button", { name: `Remove ${label} filter` }).parentElement;

describe("AdmissionsFilters", () => {
  it("reports what is typed in the search box", async () => {
    const { onSearchChange } = renderFilters();

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search admissions by patient name or MRN" }),
      "x",
    );

    expect(onSearchChange).toHaveBeenCalledWith("x");
  });

  it("shows no chips while nothing is filtered", () => {
    renderFilters();

    expect(filtersButton()).toHaveTextContent(/^Filters$/);
    expect(dateButton()).toHaveTextContent("Admitted:Any date");
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("counts the active select filters and shows a chip for each", () => {
    renderFilters({ admissionType: "ER", status: "Pending" });

    expect(filtersButton()).toHaveTextContent(/Filters\s*2/);
    expect(chip("Type")).toHaveTextContent("Type:ER");
    expect(chip("Status")).toHaveTextContent("Status:Pending");
  });

  it("sends the picked value for a select filter", async () => {
    const { onFacilityTypeChange } = renderFilters();

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("combobox", { name: "Facility type" }));
    await userEvent.click(screen.getByRole("option", { name: "SNF" }));

    expect(onFacilityTypeChange).toHaveBeenCalledWith("SNF");
  });

  it("resets only the select filters from inside the popover", async () => {
    const props = renderFilters({
      group: "DMC",
      startDate: new Date(2026, 0, 1),
    });

    await userEvent.click(filtersButton());
    await userEvent.click(screen.getByRole("button", { name: "Reset filters" }));

    expect(props.onGroupChange).toHaveBeenCalledWith("all");
    expect(props.onDateRangeChange).not.toHaveBeenCalled();
  });

  describe("date range", () => {
    it.each([
      [new Date(2026, 0, 5), new Date(2026, 0, 31), "01/05/26 – 01/31/26"],
      [new Date(2026, 0, 5), undefined, "From 01/05/26"],
      [undefined, new Date(2026, 0, 31), "Until 01/31/26"],
    ])("describes %s to %s as '%s'", (startDate, endDate, label) => {
      renderFilters({ startDate, endDate });

      expect(dateButton()).toHaveTextContent(`Admitted:${label}`);
      expect(chip("Admitted")).toHaveTextContent(`Admitted:${label}`);
    });

    it("counts toward Clear all but not the Filters count", () => {
      renderFilters({ startDate: new Date(2026, 0, 5) });

      expect(filtersButton()).toHaveTextContent(/^Filters$/);
      expect(screen.getByRole("button", { name: "Clear all" })).toBeInTheDocument();
    });

    it("is cleared by closing its chip", async () => {
      const { onDateRangeChange } = renderFilters({ startDate: new Date(2026, 0, 5) });

      await userEvent.click(screen.getByRole("button", { name: "Remove Admitted filter" }));

      expect(onDateRangeChange).toHaveBeenCalledWith(undefined, undefined);
    });

    it("is cleared from the date popover", async () => {
      const { onDateRangeChange } = renderFilters({
        startDate: new Date(2026, 0, 5),
        endDate: new Date(2026, 0, 31),
      });

      await userEvent.click(dateButton());
      await userEvent.click(screen.getByRole("button", { name: "Clear" }));

      expect(onDateRangeChange).toHaveBeenCalledWith(undefined, undefined);
    });

    it("can't be applied before a start date is picked", async () => {
      renderFilters();

      await userEvent.click(dateButton());

      expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
      expect(
        screen.getByText("Pick a start date, then an optional end date"),
      ).toBeInTheDocument();
    });

    describe("presets", () => {
      beforeEach(() => {
        // Only Date is faked, so user-event's timers still run.
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 2, 15, 14, 30));
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it.each([
        ["Last 7 days", new Date(2026, 2, 9), new Date(2026, 2, 15)],
        ["Last 30 days", new Date(2026, 1, 14), new Date(2026, 2, 15)],
        ["This month", new Date(2026, 2, 1), new Date(2026, 2, 15)],
        ["Last month", new Date(2026, 1, 1), new Date(2026, 1, 28)],
      ])("applies %s as whole days", async (preset, from, to) => {
        const { onDateRangeChange } = renderFilters();

        await userEvent.click(dateButton());
        await userEvent.click(screen.getByRole("button", { name: preset }));

        expect(onDateRangeChange).toHaveBeenCalledWith(from, to);
      });

      it("closes the popover once a preset is applied", async () => {
        renderFilters();

        await userEvent.click(dateButton());
        await userEvent.click(screen.getByRole("button", { name: "Last 7 days" }));

        expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
      });
    });
  });

  it("clears the select filters and the date range with Clear all", async () => {
    const props = renderFilters({
      status: "Current",
      startDate: new Date(2026, 0, 5),
    });

    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect(props.onStatusChange).toHaveBeenCalledWith("all");
    expect(props.onDateRangeChange).toHaveBeenCalledWith(undefined, undefined);
    expect(props.onAdmissionTypeChange).not.toHaveBeenCalled();
  });
});
