import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { RETURN_TO_HEADER, safeReturnTo } from "@/lib/return-to";

export async function getAccessToken(): Promise<string> {
  const session = await getServerSession(authOptions);

  if (!session?.access_token || session.error === "RefreshAccessTokenError") {
    const returnTo =
      safeReturnTo((await headers()).get(RETURN_TO_HEADER)) ?? "/";
    redirect(`/api/auth/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  }

  return session.access_token;
}
