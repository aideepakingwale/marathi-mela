import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "./jwt";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function startSession(user: { id: string; role: string; name: string; sessionVersion: number }) {
  const token = await signSession({ sub: user.id, role: user.role === "ADMIN" ? "ADMIN" : "CUSTOMER", name: user.name, ver: user.sessionVersion });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * The signed-in user, re-read from the database so role changes and deletions take effect at once.
 * A session from before the last password change no longer counts.
 */
export async function currentUser() {
  const claims = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const user = await db.user.findUnique({ where: { id: claims.sub }, select: { id: true, name: true, email: true, phone: true, role: true, sessionVersion: true } });
  if (!user || user.sessionVersion !== claims.ver) return null;
  const { sessionVersion: _v, ...rest } = user; // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

export async function requireUser(next = "/account") {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
