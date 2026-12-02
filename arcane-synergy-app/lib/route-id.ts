const MAX_INT32 = 2_147_483_647;

/**
 * The record id from a dynamic route segment, or null when it can't be one.
 * The API's ids are positive 32-bit integers, so anything else ("abc", "0",
 * "1.5", an overflowing number) is a missing record, not a server error.
 */
export function parseRouteId(id: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(id)) return null;
  const value = Number(id);
  return value <= MAX_INT32 ? value : null;
}
