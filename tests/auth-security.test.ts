import { describe, it } from "node:test";
import assert from "node:assert/strict";

process.env.AUTH_SECRET = "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz";

const { hashPassword, verifyPassword } = await import("../src/lib/auth/password.ts");
const { signAccessToken, verifyAccessToken, opaqueToken, hashToken } = await import(
  "../src/lib/auth/tokens.ts"
);
const { isCrossSiteRequest } = await import("../src/lib/auth/csrf.ts");
const { safeRedirectUrl, defaultPostAuthPath } = await import("../src/lib/auth/redirects.ts");

describe("Auth security helpers", () => {
  it("hashes passwords with scrypt and verifies in constant time", async () => {
    const encoded = await hashPassword("Rahasia2026!");
    assert.match(encoded, /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/);
    assert.equal(await verifyPassword("Rahasia2026!", encoded), true);
    assert.equal(await verifyPassword("SalahSekali!", encoded), false);
    assert.equal(await verifyPassword("Rahasia2026!", "scrypt:not-a-hash"), false);

    const second = await hashPassword("Rahasia2026!");
    assert.notEqual(second, encoded);
  });

  it("signs and verifies access JWT bound to session id", async () => {
    const token = await signAccessToken("user_123", "session_456");
    const claims = await verifyAccessToken(token);
    assert.ok(claims);
    assert.equal(claims.userId, "user_123");
    assert.equal(claims.sessionId, "session_456");
    assert.ok(claims.exp > Date.now() / 1000);

    const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    assert.equal(await verifyAccessToken(tampered), null);
    assert.equal(await verifyAccessToken("not-a-jwt"), null);
  });

  it("rejects AUTH_SECRET shorter than 32 characters", async () => {
    const previous = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "short";
    try {
      await assert.rejects(async () => signAccessToken("user", "session"), /AUTH_SECRET/);
    } finally {
      process.env.AUTH_SECRET = previous;
    }
  });

  it("generates opaque tokens with hashed storage", () => {
    const raw = opaqueToken();
    assert.match(raw, /^[a-zA-Z0-9_-]{43}$/);
    assert.equal(hashToken(raw), hashToken(raw));
    assert.notEqual(hashToken(raw), raw);
    assert.notEqual(opaqueToken(), tokenWithDifferentValue(raw));
  });

  it("flags cross-site state-changing requests", () => {
    const same = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    const cross = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const noOrigin = new Request("http://localhost:3000/api/auth/login", { method: "POST" });
    const fetchSite = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });

    const lanSame = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { host: "192.168.0.104:3000", origin: "http://192.168.0.104:3000" },
    });
    const lanCross = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { host: "192.168.0.104:3000", origin: "http://192.168.0.99:3000" },
    });

    assert.equal(isCrossSiteRequest(same), false);
    assert.equal(isCrossSiteRequest(cross), true);
    assert.equal(isCrossSiteRequest(noOrigin), false);
    assert.equal(isCrossSiteRequest(fetchSite), true);
    assert.equal(isCrossSiteRequest(lanSame), false);
    assert.equal(isCrossSiteRequest(lanCross), true);
  });

  it("sanitizes open redirects to local post-auth path", () => {
    assert.equal(defaultPostAuthPath(), "/dash");
    assert.equal(safeRedirectUrl("/dash/products?tab=1"), "/dash/products?tab=1");
    assert.equal(safeRedirectUrl("https://evil.example/phish"), "/dash");
    assert.equal(safeRedirectUrl("//evil.example"), "/dash");
    assert.equal(safeRedirectUrl("/\\evil.example"), "/dash");
    assert.equal(safeRedirectUrl("javascript:alert(1)"), "/dash");
    assert.equal(safeRedirectUrl("/dash\r\nSet-Cookie: x=1"), "/dash");
    assert.equal(safeRedirectUrl(null), "/dash");
  });
});

function tokenWithDifferentValue(raw: string) {
  return raw.split("").reverse().join("");
}
