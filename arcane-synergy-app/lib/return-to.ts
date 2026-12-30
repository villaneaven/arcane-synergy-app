/**
 * Request header the proxy sets to the page being requested, so Server
 * Components (which can't read their own URL) know where to send the user
 * back to after signing in. The proxy overwrites any value the browser sent.
 */
export const RETURN_TO_HEADER = "x-return-to";

const ORIGIN = "http://return-to.invalid";

/**
 * Returns `value` as a same-site path (path, query and hash) that is safe to
 * redirect to after sign-in, or null when there is nowhere useful to return to.
 * Anything that would leave the site ("//evil.test", "/\\evil.test",
 * "https://evil.test") is rejected, as are the home page and /login itself.
 */
export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;

  let url: URL;
  try {
    url = new URL(value, ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== ORIGIN) return null;

  const { pathname } = url;
  // Normalizing "/.//evil.test" yields "//evil.test", which a browser would
  // read as another host, so the cleaned-up path is checked again.
  if (pathname.startsWith("//") || pathname.startsWith("/\\")) return null;
  if (pathname === "/login" || pathname.startsWith("/login/")) return null;

  const path = pathname + url.search + url.hash;
  return path === "/" ? null : path;
}
