import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PORTAL_PREFIXES = [
  "/admin",
  "/coach",
  "/official",
  "/newsroom",
  "/manager",
  "/account",
];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtectedPortal = PROTECTED_PORTAL_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  if (isProtectedPortal) {
    const token = req.cookies.get("ufl_session")?.value;
    if (!token || token.length < 20) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/auth/login";
      loginUrl.searchParams.set("next", pathname);
      const res = NextResponse.redirect(loginUrl, 307);
      res.headers.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private, max-age=0"
      );
      res.headers.set("Pragma", "no-cache");
      res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/coach/:path*",
    "/official/:path*",
    "/newsroom/:path*",
    "/manager/:path*",
    "/account/:path*",
  ],
};
