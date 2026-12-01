import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 8;
const COLUMNS = 6;

// Every page under /forms is a filter bar over a table, so the
// placeholder takes that shape and the layout doesn't jump when data arrives.
export default function FormsLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="block px-8 py-4 bg-background dark:bg-black"
    >
      <span className="sr-only">Loading…</span>

      <div aria-hidden="true">
        <div className="flex flex-wrap items-center gap-2 py-4">
          <Skeleton className="h-9 w-full max-w-sm" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="ml-auto h-9 w-28" />
        </div>

        <div className="overflow-hidden rounded-md border">
          <div className="flex gap-4 border-b bg-muted/50 px-4 py-3">
            {Array.from({ length: COLUMNS }, (_, i) => (
              <Skeleton key={i} className="h-4 flex-1" />
            ))}
          </div>
          {Array.from({ length: ROWS }, (_, row) => (
            <div key={row} className="flex gap-4 border-b px-4 py-3 last:border-b-0">
              {Array.from({ length: COLUMNS }, (_, i) => (
                <Skeleton key={i} className="h-4 flex-1" />
              ))}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 py-4">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
    </div>
  );
}
