"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { grantWelcomeBonus } from "@/lib/loyalty";
import { emailPasswordChanged, emailPasswordReset } from "@/lib/notify";
import { RESET_MINUTES, RESETS_PER_HOUR, hashResetToken, newResetToken } from "@/lib/reset-token";
import { fieldErrors, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, type FormState } from "@/lib/validation";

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

/**
 * Emails a reset link. The answer is the same whether or not the email has an account,
 * and the email is sent after the response, so neither the message nor the timing gives that away.
 */
export async function forgotPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("forgot", 5, 15 * 60_000))) return { message: "Too many attempts. Please wait a few minutes and try again." };
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const email = parsed.data.email;
  const ip = await clientIp();
  after(async () => {
    try {
      const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
      if (!user) return;
      const recent = await db.passwordReset.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60 * 60_000) } } });
      if (recent >= RESETS_PER_HOUR) return;
      const token = newResetToken();
      await db.passwordReset.create({ data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000), ip } });
      await emailPasswordReset(user, token);
      await audit(user.id, "user.password_reset_requested", "User", user.id, { ip });
    } catch (e) {
      console.error("password reset request failed", e);
    }
  });
  return { ok: true, message: `If there's an account for ${email}, we've emailed it a link to choose a new password. The link works for ${RESET_MINUTES} minutes. Check your spam folder if it hasn't arrived in a few minutes.` };
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("reset", 10, 15 * 60_000))) return { message: "Too many attempts. Please wait a few minutes and try again." };
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    return errors.token ? { message: "This link isn't valid. Ask for a new one." } : { errors };
  }
  const { token, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const user = await db.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findUnique({ where: { tokenHash: hashResetToken(token) } });
    if (!reset || reset.usedAt || reset.expiresAt <= now) return null;
    // Claim the link, so two tabs can't both use it.
    const claimed = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: now } });
    if (claimed.count !== 1) return null;
    // Any other links for this account stop working, and every device is logged out.
    await tx.passwordReset.updateMany({ where: { userId: reset.userId, usedAt: null }, data: { usedAt: now } });
    return tx.user.update({ where: { id: reset.userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
  });
  if (!user) return { message: "This link has expired or has already been used. Ask for a new one." };
  await audit(user.id, "user.password_reset", "User", user.id, { ip: await clientIp() });
  await emailPasswordChanged(user);
  await startSession(user);
  redirect(user.role === "ADMIN" ? "/admin" : "/account?password=changed");
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}
