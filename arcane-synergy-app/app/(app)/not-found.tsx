import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteStatus } from "@/components/route-status";

// Fallback for notFound() in any page inside the app shell that doesn't have
// a more specific not-found.tsx; keeps the sidebar in place.
export default function AppNotFound() {
  return (
    <RouteStatus
      icon={SearchX}
      title="Page not found"
      description="We couldn't find what you were looking for. It may have been removed, or the link may be wrong."
    >
      <Button asChild>
        <Link href="/">Go to home</Link>
      </Button>
    </RouteStatus>
  );
}
