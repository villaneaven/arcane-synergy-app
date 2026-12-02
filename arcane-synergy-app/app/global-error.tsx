"use client";

import "./globals.css";
import { RouteError } from "@/components/route-error";

// Last resort for an error in the root layout. It replaces the whole document,
// so it brings its own <html>, <body> and styles.
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <title>Something went wrong | Synergy Care Tracker</title>
        <RouteError error={error} retry={retry} fullScreen />
      </body>
    </html>
  );
}
