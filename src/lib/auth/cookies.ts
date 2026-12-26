import type { NextResponse } from "next/server";
import { defaultWorkspaceSlug } from "./redirects.ts";

export const sessionAge = 30 * 24 * 3600;
const options = { path: "/", sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
const domain = () => process.env.INSTANCE_TENANCY === "multi" ? process.env.AUTH_COOKIE_DOMAIN : undefined;

export function setWorkspaceCookies(response: NextResponse, slug = defaultWorkspaceSlug()) {
  response.cookies.set("AP_org", slug, { ...options, domain: domain(), maxAge: sessionAge });
  response.cookies.set("AP_tenancy", process.env.INSTANCE_TENANCY || "single", { ...options, maxAge: sessionAge });
}

export function setSessionCookies(response: NextResponse, access: string, refresh: string) {
  const scope = { ...options, domain: domain() };
  response.cookies.set("AP_access", access, { ...scope, httpOnly: true, maxAge: 900 });
  response.cookies.set("AP_refresh", refresh, { ...scope, httpOnly: true, maxAge: sessionAge });
  response.cookies.set("AP_session", "1", { ...scope, maxAge: sessionAge });
  setWorkspaceCookies(response);
}

export function clearAuthCookies(response: NextResponse) {
  for (const name of ["AP_access", "AP_refresh", "AP_session", "AP_org", "AP_tenancy"]) {
    response.cookies.set(name, "", { ...options, maxAge: 0 });
  }
  const previousDomain = process.env.AUTH_COOKIE_DOMAIN;
  if (previousDomain && /^\.?[a-z0-9.-]+$/i.test(previousDomain)) {
    for (const name of ["AP_access", "AP_refresh", "AP_session", "AP_org", "AP_tenancy"]) {
      response.headers.append("Set-Cookie", `${name}=; Domain=${previousDomain}; Path=/; Max-Age=0; SameSite=Lax`);
    }
  }
}
