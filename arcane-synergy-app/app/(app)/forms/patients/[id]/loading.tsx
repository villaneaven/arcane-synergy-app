import { Skeleton } from "@/components/ui/skeleton";

const SECTION =
  "rounded-2xl border border-l-4 border-gray-200 bg-background p-6 shadow-sm dark:border-gray-700";

function DetailRows({ count }: { count: number }) {
  return (
    <div className="mt-4 space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex justify-between gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
        </div>
      ))}
    </div>
  );
}

// Mirrors the patient page: header, two summary cards, admissions table.
export default function PatientLoading() {
  return (
    <main role="status" aria-live="polite" className="mx-auto max-w-5xl p-6">
      <span className="sr-only">Loading patient…</span>

      <div aria-hidden="true">
        <div className="mb-6 space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-56" />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className={SECTION}>
            <Skeleton className="h-6 w-48" />
            <DetailRows count={2} />
          </section>
          <section className={SECTION}>
            <Skeleton className="h-6 w-40" />
            <DetailRows count={4} />
          </section>
        </div>

        <section className={`mt-6 ${SECTION}`}>
          <Skeleton className="h-6 w-32" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
