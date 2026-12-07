"use client";

import { RouteError } from "@/components/route-error";

// Replaces only the page, so the sidebar stays usable while a page fails.
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <RouteError error={error} retry={retry} />;
}
