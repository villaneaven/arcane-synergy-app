import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_COOKIES,
  PAGE_SIZE_OPTIONS,
  parsePageSize,
  savePageSize,
} from "@/components/data-table/page-size";

/**
 * Each table remembers its page size in its own cookie. The server reads the
 * cookie back through parsePageSize, so anything a user (or a stale cookie)
 * can put there must fall back to a size the table actually offers.
 */
describe("page size", () => {
  it("defaults to a size the tables offer", () => {
    expect(PAGE_SIZE_OPTIONS).toContain(DEFAULT_PAGE_SIZE);
  });

  it.each(PAGE_SIZE_OPTIONS.map(String))("accepts the offered size %s", (value) => {
    expect(parsePageSize(value)).toBe(Number(value));
  });

  it.each([
    ["a missing cookie", undefined],
    ["an empty cookie", ""],
    ["a size the table does not offer", "25"],
    ["a size above the largest option", "1000"],
    ["zero", "0"],
    ["a negative size", "-10"],
    ["a fractional size", "10.5"],
    ["text", "abc"],
  ])("falls back to the default for %s", (_label, value) => {
    expect(parsePageSize(value)).toBe(DEFAULT_PAGE_SIZE);
  });
});

describe("page size cookies", () => {
  afterEach(() => {
    for (const cookie of Object.values(PAGE_SIZE_COOKIES)) {
      document.cookie = `${cookie}=; path=/; max-age=0`;
    }
  });

  it("keeps the cookie names the tables already use", () => {
    expect(PAGE_SIZE_COOKIES).toEqual({
      admissions: "admissions-table-page-size",
      gaps: "gaps-table-page-size",
      patients: "patients-table-page-size",
    });
  });

  it("gives every table a distinct cookie", () => {
    const names = Object.values(PAGE_SIZE_COOKIES);
    expect(new Set(names).size).toBe(names.length);
  });

  it("saves a size the server can read back", () => {
    savePageSize(PAGE_SIZE_COOKIES.gaps, 30);

    const saved = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${PAGE_SIZE_COOKIES.gaps}=`))
      ?.split("=")[1];
    expect(parsePageSize(saved)).toBe(30);
  });
});
