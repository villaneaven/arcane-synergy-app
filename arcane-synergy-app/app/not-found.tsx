import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteStatus } from "@/components/route-status";

// Unmatched URLs land here, outside the app shell.
export default function NotFound() {
  return (
    <RouteStatus
      icon={SearchX}
      title="Page not found"
      description="The page you're looking for doesn't exist or has moved. Check the address, or head back home."
      fullScreen
    >
      <Button asChild>
        <Link href="/">Go to home</Link>
      </Button>
    </RouteStatus>
  );
}
