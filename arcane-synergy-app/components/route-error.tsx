"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteStatus } from "@/components/route-status";

/**
 * Server errors reach the client with a generic message in production, plus a
 * digest that matches the server log entry. Showing the digest gives people
 * something to quote when they report the problem.
 */
function digestOf(error: unknown): string | undefined {
  if (error instanceof Error && "digest" in error && typeof error.digest === "string") {
    return error.digest;
  }
  return undefined;
}

export function RouteError({
  error,
  retry,
  fullScreen = false,
}: {
  error: unknown;
  retry: () => void;
  fullScreen?: boolean;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = digestOf(error);

  return (
    <RouteStatus
      icon={TriangleAlert}
      title="Something went wrong"
      fullScreen={fullScreen}
      description={
        <>
          <p>
            This page couldn&apos;t be loaded. It&apos;s often temporary, so try
            again in a moment.
          </p>
          {digest ? (
            <p className="mt-3 text-xs">
              If it keeps happening, report it with this reference:{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                {digest}
              </code>
            </p>
          ) : null}
        </>
      }
    >
      <Button onClick={() => retry()}>
        <RotateCw />
        Try again
      </Button>
      <Button variant="outline" asChild>
        <Link href="/">Go to home</Link>
      </Button>
    </RouteStatus>
  );
}
