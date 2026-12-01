"use client";

import { RouteError } from "@/components/route-error";

// Catches errors outside the app shell: the login page and the (app) layout
// itself, which (app)/error.tsx can't wrap.
export default function RootError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <RouteError error={error} retry={retry} fullScreen />;
}
