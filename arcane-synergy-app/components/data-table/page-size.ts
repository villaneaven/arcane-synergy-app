export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50];
export const DEFAULT_PAGE_SIZE = 10;

/**
 * Each server-paged table remembers its page size in its own cookie, so the
 * server can render the first page at the size the user last picked.
 */
export const PAGE_SIZE_COOKIES = {
  admissions: "admissions-table-page-size",
  gaps: "gaps-table-page-size",
  patients: "patients-table-page-size",
} as const;

/** Reads a page-size cookie back, falling back to the default for anything the table doesn't offer. */
export function parsePageSize(value: string | undefined): number {
  const parsed = Number(value);
  return PAGE_SIZE_OPTIONS.includes(parsed) ? parsed : DEFAULT_PAGE_SIZE;
}

/** Remembers the chosen page size for a year. */
export function savePageSize(cookie: string, pageSize: number) {
  document.cookie = `${cookie}=${pageSize}; path=/; max-age=31536000; SameSite=Lax`;
}
