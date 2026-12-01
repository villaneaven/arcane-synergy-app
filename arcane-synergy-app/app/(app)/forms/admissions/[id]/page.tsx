import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Transfer } from "./columns";
import { TransferTableWrapper } from "./transfer-table-wrapper";
import { getAccessToken } from "@/lib/auth";
import { getServerApiBaseUrl } from "@/lib/api";
import { parseRouteId } from "@/lib/route-id";
import { notFound } from "next/navigation";

export default async function Transfers({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const accessToken = await getAccessToken();
  const { id } = await params;
  if (parseRouteId(id) === null) notFound();

  const init: RequestInit = {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };

  const [admissionRes, res] = await Promise.all([
    fetch(`${getServerApiBaseUrl()}/api/admissions/${id}`, init),
    fetch(`${getServerApiBaseUrl()}/api/transfers/admission/${id}`, init),
  ]);

  if (admissionRes.status === 404) notFound();

  if (!admissionRes.ok) {
    throw new Error("Failed to fetch admission");
  }

  if (!res.ok) {
    throw new Error("Failed to fetch transfers");
  }

  const data: Transfer[] = await res.json();

  return (
    <div className="block px-8 py-4 justify-center bg-background font-sans dark:bg-black">
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link href="/forms/admissions">
          <ArrowLeft />
          Back to Admissions
        </Link>
      </Button>
      <TransferTableWrapper initialData={data} admissionId={id} />
    </div>
  );
}
