import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

const AUTH_COOKIE = "ssfm_session";

const protectedPaths = [
  "/dashboard",
  "/company-setup",
  "/money-received",
  "/expenses",
  "/purchases",
  "/investments",
  "/invoices",
  "/vat-reports",
  "/cash-flow-ledger",
  "/vendors",
  "/customers",
  "/reports",
  "/settings",
  "/logs",
];

function isProtectedPath(pathname: string) {
  return protectedPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

async function hasValidSession(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token || !secret || secret.length < 24) {
    return false;
  }

  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loggedIn = await hasValidSession(request);

  if (pathname === "/login" && loggedIn) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (isProtectedPath(pathname) && !loggedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/dashboard/:path*",
    "/company-setup/:path*",
    "/money-received/:path*",
    "/expenses/:path*",
    "/purchases/:path*",
    "/investments/:path*",
    "/invoices/:path*",
    "/vat-reports/:path*",
    "/cash-flow-ledger/:path*",
    "/vendors/:path*",
    "/customers/:path*",
    "/reports/:path*",
    "/settings/:path*",
    "/logs/:path*",
  ],
};
