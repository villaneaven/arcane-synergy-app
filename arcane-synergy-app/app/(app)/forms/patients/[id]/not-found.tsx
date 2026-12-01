import Link from "next/link";
import { ArrowLeft, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RouteStatus } from "@/components/route-status";

export default function PatientNotFound() {
  return (
    <RouteStatus
      icon={UserX}
      title="Patient not found"
      description="This patient doesn't exist. They may have been deleted, or the link may be wrong."
    >
      <Button asChild>
        <Link href="/forms/patients">
          <ArrowLeft />
          Back to Patients
        </Link>
      </Button>
    </RouteStatus>
  );
}
