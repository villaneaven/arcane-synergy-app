import { describe, expect, it } from "vitest";
import { matchesSearch } from "@/app/(app)/forms/admissions/[id]/sub-data-table";
import type { Transfer } from "@/app/(app)/forms/admissions/[id]/columns";

function transfer(overrides: Partial<Transfer> = {}): Transfer {
  return {
    transferId: "1",
    admissionId: "1",
    admission: {} as Transfer["admission"],
    admissionDate: "2026-11-01T00:00:00",
    dischargeDate: undefined,
    isFinalDischarge: false,
    facilityType: "SNF",
    facility: "Mercy General",
    type: "Readmission",
    timeOfAdmission: "08:00",
    dx: "CHF exacerbation",
    notificationSource: "Hospital portal",
    dateNotified: "2026-11-02T00:00:00",
    dischargeTo: "Home health",
    notes: "Family requested callback",
    lastEditedBy: undefined,
    lastEditedAt: undefined,
    ...overrides,
  };
}

describe("matchesSearch", () => {
  it("matches every transfer when the search is empty or blank", () => {
    expect(matchesSearch(transfer(), "")).toBe(true);
    expect(matchesSearch(transfer(), "   ")).toBe(true);
  });

  it("matches on facility, DX, notification source, discharge to and notes", () => {
    expect(matchesSearch(transfer(), "Mercy")).toBe(true);
    expect(matchesSearch(transfer(), "CHF")).toBe(true);
    expect(matchesSearch(transfer(), "portal")).toBe(true);
    expect(matchesSearch(transfer(), "Home health")).toBe(true);
    expect(matchesSearch(transfer(), "callback")).toBe(true);
  });

  it("matches anywhere in the text, ignoring case and surrounding spaces", () => {
    expect(matchesSearch(transfer(), "  general ")).toBe(true);
    expect(matchesSearch(transfer(), "EXACERB")).toBe(true);
  });

  it("doesn't match on type or facility type, which have their own filters", () => {
    expect(matchesSearch(transfer(), "Readmission")).toBe(false);
    expect(matchesSearch(transfer(), "SNF")).toBe(false);
  });

  it("skips fields that are missing", () => {
    const sparse = transfer({
      facility: undefined,
      dx: undefined,
      notificationSource: undefined,
      dischargeTo: undefined,
      notes: "Mercy",
    });
    expect(matchesSearch(sparse, "mercy")).toBe(true);
    expect(matchesSearch(sparse, "CHF")).toBe(false);
  });
});
