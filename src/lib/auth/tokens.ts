import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith("replace-with-")) {
    throw new Error("AUTH_SECRET requires at least 32 secret characters");
  }
  return new TextEncoder().encode(secret);
}

export const opaqueToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function signAccessToken(userId: string, sessionId: string) {
  return new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256" })
    .setSubject(userId).setIssuer("aurpact").setAudience("aurpact-workspace")
    .setIssuedAt().setExpirationTime("15m").sign(key());
}

export async function verifyAccessToken(token: string) {
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"], issuer: "aurpact", audience: "aurpact-workspace",
    });
    if (payload.sub && typeof payload.sid === "string" && payload.exp) {
      return { userId: payload.sub, sessionId: payload.sid, exp: payload.exp };
    }
  } catch { /* Expired or invalid access credentials. */ }
  return null;
}
