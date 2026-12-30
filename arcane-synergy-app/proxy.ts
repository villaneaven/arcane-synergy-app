import { NextRequest, NextResponse } from 'next/server'
import { getToken } from "next-auth/jwt";
import { RETURN_TO_HEADER, safeReturnTo } from "@/lib/return-to";

// 1. Specify public routes (everything else is protected)
const publicRoutes = ['/login']

export default async function proxy(req: NextRequest) {
  // 2. Check if the current route is public
  const path = req.nextUrl.pathname
  const isPublicRoute = publicRoutes.includes(path);

  // 3. Get token and session information
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const isAuthenticated = !!token;

  // 4. Redirect to /login if the user is not authenticated and trying to access
  // a protected route, remembering the page so sign-in can return to it
  if (!isPublicRoute && !isAuthenticated) {
    const loginUrl = new URL("/login", req.nextUrl);
    const returnTo = safeReturnTo(path + req.nextUrl.search);
    if (returnTo) loginUrl.searchParams.set("callbackUrl", returnTo);
    return NextResponse.redirect(loginUrl);
  }

  // 5. Redirect an authenticated user away from the public route, back to the
  // page they were sent to sign in from (or the home page)
  if (isPublicRoute && isAuthenticated) {
    const returnTo = safeReturnTo(req.nextUrl.searchParams.get("callbackUrl"));
    return NextResponse.redirect(new URL(returnTo ?? "/", req.nextUrl));
  }

  // 6. Tell Server Components which page this is, so getAccessToken can send
  // the user back here if their session has to be renewed
  const headers = new Headers(req.headers);
  headers.set(RETURN_TO_HEADER, path + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// Routes Proxy should not run on
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon\\.ico|.*\\.png$).*)'],
}
