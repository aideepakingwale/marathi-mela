"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { grantWelcomeBonus } from "@/lib/loyalty";
import { fieldErrors, loginSchema, registerSchema, type FormState } from "@/lib/validation";

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("timing-equaliser-not-a-password"));

/** Only allow redirects to paths on this site. */
function safeNext(v: FormDataEntryValue | null, fallback: string) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("register", 5, 15 * 60_000))) return { message: "Too many attempts. Please wait a few minutes and try again." };
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) {
    return { errors: { email: "An account with this email already exists. Try logging in." } };
  }
  const user = await db.user.create({
    data: { name: d.name, email: d.email, phone: d.phone, marketingOptIn: d.marketingOptIn, passwordHash: await hashPassword(d.password) },
  });
  await audit(user.id, "user.registered", "User", user.id);
  await grantWelcomeBonus(user.id);
  await startSession(user);
  redirect(safeNext(form.get("next"), "/festivals"));
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("login", 10, 15 * 60_000))) return { message: "Too many attempts. Please wait a few minutes and try again." };
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) return { message: "Email or password is not right." };
  await startSession(user);
  redirect(safeNext(form.get("next"), user.role === "ADMIN" ? "/admin" : "/account"));
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}
