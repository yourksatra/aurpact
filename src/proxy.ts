import { NextRequest, NextResponse } from "next/server.js";
import { defaultWorkspaceSlug, safeRedirectUrl } from "./lib/auth/redirects.ts";
import { setWorkspaceCookies } from "./lib/auth/cookies.ts";

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const path = url.pathname;
  const single = process.env.INSTANCE_TENANCY !== "multi";
  const session = request.cookies.has("AP_access") && request.cookies.has("AP_session");
  if (path === "/redirect_from_auth") {
    return NextResponse.redirect(new URL(safeRedirectUrl(url.searchParams.get("next"), url.origin), url.origin));
  }
  if (single && (path === "/home" || /^\/admin(?:\/|$)/.test(path))) {
    return NextResponse.redirect(new URL(session ? "/dash" : "/login", url.origin));
  }
  if (path === "/login" && session && !url.searchParams.has("next")) {
    return NextResponse.redirect(new URL("/dash", url.origin));
  }
  const headers = new Headers(request.headers);
  for (const name of Array.from(headers.keys())) if (name.startsWith("x-ap-")) headers.delete(name);
  const slug = path.match(/^\/orgs\/([^/]+)/)?.[1] ?? defaultWorkspaceSlug();
  headers.set("x-ap-org", slug);
  headers.set("x-ap-tenancy", single ? "single" : "multi");
  const init = { request: { headers } };
  if (path === "/health") url.pathname = "/api/health";
  else if (/^\/(login|signup|forgot|reset|verify-email)$/.test(path)) url.pathname = "/auth" + path;
  else if (single && /^\/dash(?:\/|$)/.test(path)) url.pathname = "/orgs/" + slug + path;
  else return NextResponse.next(init);
  const response = NextResponse.rewrite(url, init);
  if (path !== "/health") setWorkspaceCookies(response, slug);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
