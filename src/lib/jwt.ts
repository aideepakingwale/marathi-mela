// Edge-safe token helpers (used by middleware and by server code).
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "mm_session";
export const SESSION_DAYS = 7;

export type SessionClaims = { sub: string; role: "CUSTOMER" | "ADMIN"; name: string; /** User.sessionVersion when signed in */ ver: number };

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ role: claims.role, name: claims.name, ver: claims.ver })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || (payload.role !== "CUSTOMER" && payload.role !== "ADMIN")) return null;
    return { sub: payload.sub, role: payload.role, name: String(payload.name ?? ""), ver: Number(payload.ver ?? 0) || 0 };
  } catch {
    return null;
  }
}
