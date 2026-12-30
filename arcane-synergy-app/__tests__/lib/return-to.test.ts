import { describe, expect, it } from "vitest";
import { safeReturnTo } from "@/lib/return-to";

describe("safeReturnTo", () => {
  it.each([
    ["/forms/patients", "/forms/patients"],
    ["/forms/admissions/12?tab=transfers", "/forms/admissions/12?tab=transfers"],
    ["/forms/gaps#row-4", "/forms/gaps#row-4"],
    ["/reports/../forms/patients", "/forms/patients"],
  ])("keeps the same-site path %s", (value, expected) => {
    expect(safeReturnTo(value)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "forms/patients",
    "https://evil.test/",
    "//evil.test/phish",
    "/\\evil.test",
    "/.//evil.test",
    "javascript:alert(1)",
  ])("rejects %s, which does not stay on this site", (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });

  it.each(["/", "/login", "/login?callbackUrl=%2F", "/login/extra"])(
    "has nowhere useful to return to for %s",
    (value) => {
      expect(safeReturnTo(value)).toBeNull();
    },
  );
});
