import { describe, expect, it } from "vitest";
import { parseRouteId } from "@/lib/route-id";

describe("parseRouteId", () => {
  it("accepts positive 32-bit integers", () => {
    expect(parseRouteId("1")).toBe(1);
    expect(parseRouteId("42")).toBe(42);
    expect(parseRouteId("2147483647")).toBe(2147483647);
  });

  it.each(["", "0", "-1", "01", "1.5", "1e3", "abc", "12abc", " 7", "2147483648", "99999999999"])(
    "rejects %j",
    (id) => {
      expect(parseRouteId(id)).toBeNull();
    },
  );
});
