import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, TOKEN_COOKIE, hasDashboardSession } from "@/lib/auth-storage";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawToken = request.cookies.get(TOKEN_COOKIE)?.value;
  const accessToken = rawToken ? decodeURIComponent(rawToken) : undefined;
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const signedIn = hasDashboardSession(accessToken, session);

  const isDashboard = pathname.startsWith("/dashboard");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isDashboard && !signedIn) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && signedIn) {
    return NextResponse.redirect(new URL("/dashboard/appointments", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
