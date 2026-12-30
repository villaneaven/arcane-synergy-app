"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoginForm } from "@/components/login-form"
import { safeReturnTo } from "@/lib/return-to"

export default function LoginPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    // If user is already logged in, send them to the page they came from
    if (status === "authenticated" && session) {
      const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
      router.push(safeReturnTo(callbackUrl) ?? "/");
    }
  }, [status, session, router]);

  // Show loading state while checking authentication
  if (status === "loading") {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <p className="text-center text-sm text-gray-500">Checking authentication...</p>
        </div>
      </div>
    );
  }

  // Only show login page if not authenticated
  if (status === "unauthenticated") {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <LoginForm />
        </div>
      </div>
    );
  }

  return null;
}
