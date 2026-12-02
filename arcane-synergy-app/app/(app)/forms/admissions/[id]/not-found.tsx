import Link from "next/link";
import { ArrowLeft, FileX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteStatus } from "@/components/route-status";

export default function AdmissionNotFound() {
  return (
    <RouteStatus
      icon={FileX}
      title="Admission not found"
      description="This admission doesn't exist. It may have been deleted, or the link may be wrong."
    >
      <Button asChild>
        <Link href="/forms/admissions">
          <ArrowLeft />
          Back to Admissions
        </Link>
      </Button>
    </RouteStatus>
  );
}
