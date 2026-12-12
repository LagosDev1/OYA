import { NextResponse, type NextRequest } from "next/server";

/**
 * Serve each app on its own subdomain from one deployment:
 *   oya.ng → customer · vendor.oya.ng → /vendor · rider.oya.ng → /rider · admin.oya.ng → /admin
 */
const APPS = ["vendor", "rider", "admin"];

export function proxy(req: NextRequest) {
  const sub = (req.headers.get("host") ?? "").split(".")[0];
  if (sub && APPS.includes(sub) && !req.nextUrl.pathname.startsWith(`/${sub}`)) {
    const url = req.nextUrl.clone();
    url.pathname = `/${sub}${req.nextUrl.pathname === "/" ? "" : req.nextUrl.pathname}`;
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|api|favicon.ico|.*\\..*).*)"] };
