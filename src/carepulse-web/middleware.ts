import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE, isTokenExpired } from "@/lib/auth-storage";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const hasValidToken = Boolean(token && !isTokenExpired(decodeURIComponent(token)));

  const isDashboard = pathname.startsWith("/dashboard");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isDashboard && !hasValidToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && hasValidToken) {
    return NextResponse.redirect(new URL("/dashboard/appointments", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
