import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { NextRequest } from "next/server.js";

process.env.INSTANCE_TENANCY = "single";
process.env.DEFAULT_WORKSPACE_SLUG = "aurenco-core";

const { proxy } = await import("../src/proxy.ts");

const call = (path: string, init?: { cookie?: string }) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, init?.cookie ? { headers: { cookie: init.cookie } } : undefined));

describe("Proxy routing rules (single tenancy)", () => {
  it("rewrites auth aliases to /auth/*", () => {
    for (const name of ["login", "signup", "forgot", "reset", "verify-email"]) {
      const res = call(`/${name}`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-middleware-rewrite"), `http://localhost:3000/auth/${name}`);
      assert.match(res.headers.get("set-cookie") ?? "", /AP_org=aurenco-core/);
    }
  });

  it("rewrites /dash and /dash/* to default workspace", () => {
    const root = call("/dash");
    assert.equal(root.headers.get("x-middleware-rewrite"), "http://localhost:3000/orgs/aurenco-core/dash");

    const nested = call("/dash/products?tab=active");
    assert.equal(
      nested.headers.get("x-middleware-rewrite"),
      "http://localhost:3000/orgs/aurenco-core/dash/products?tab=active"
    );
    assert.equal(nested.headers.get("x-middleware-request-x-ap-org"), "aurenco-core");
    assert.equal(nested.headers.get("x-middleware-request-x-ap-tenancy"), "single");
  });

  it("keeps landing page pass-through with workspace header", () => {
    const res = call("/");
    assert.equal(res.headers.get("x-middleware-next"), "1");
    assert.equal(res.headers.get("x-middleware-rewrite"), null);
    assert.equal(res.headers.get("x-middleware-request-x-ap-org"), "aurenco-core");
  });

  it("rewrites /health to /api/health without workspace cookies", () => {
    const res = call("/health");
    assert.equal(res.headers.get("x-middleware-rewrite"), "http://localhost:3000/api/health");
    assert.equal(res.headers.get("set-cookie"), null);
  });

  it("guards /redirect_from_auth against open redirects", () => {
    const local = call("/redirect_from_auth?next=%2Fdash%2Fproducts");
    assert.equal(local.status, 307);
    assert.equal(local.headers.get("location"), "http://localhost:3000/dash/products");

    const external = call("/redirect_from_auth?next=https%3A%2F%2Fevil.example");
    assert.equal(external.status, 307);
    assert.equal(external.headers.get("location"), "http://localhost:3000/dash");

    const protocolRelative = call("/redirect_from_auth?next=%2F%2Fevil.example");
    assert.equal(protocolRelative.headers.get("location"), "http://localhost:3000/dash");
  });

  it("redirects /admin and /home in single mode to dash or login", () => {
    const anon = call("/admin");
    assert.equal(anon.status, 307);
    assert.equal(anon.headers.get("location"), "http://localhost:3000/login");

    const authed = call("/admin/users", { cookie: "AP_access=x; AP_session=1" });
    assert.equal(authed.headers.get("location"), "http://localhost:3000/dash");

    const home = call("/home");
    assert.equal(home.headers.get("location"), "http://localhost:3000/login");
  });

  it("redirects logged-in session away from /login unless next present", () => {
    const plain = call("/login", { cookie: "AP_access=x; AP_session=1" });
    assert.equal(plain.status, 307);
    assert.equal(plain.headers.get("location"), "http://localhost:3000/dash");

    const withNext = call("/login?next=%2Fdash%2Foffers", { cookie: "AP_access=x; AP_session=1" });
    assert.equal(withNext.headers.get("x-middleware-rewrite"), "http://localhost:3000/auth/login?next=%2Fdash%2Foffers");
  });

  it("does not implement Google OAuth routes", () => {
    assert.equal(existsSync("src/app/auth/callback/google"), false);
    assert.equal(existsSync("src/app/api/auth/google"), false);
    const res = call("/auth/callback/google");
    assert.equal(res.headers.get("x-middleware-rewrite"), null);
  });
});
