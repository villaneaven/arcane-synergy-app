import { Spinner } from "@/components/ui/spinner";

// Neutral fallback for pages that aren't tables (home, reports). Table pages
// under /forms have their own skeleton.
export default function AppLoading() {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <Spinner className="size-6 text-muted-foreground" />
    </div>
  );
}
