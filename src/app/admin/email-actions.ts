"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { emailSetup } from "@/lib/mailer";
import { emailTest, emailWaitlistSeats, resendLoggedEmail, sendFestivalReminders } from "@/lib/notify";
import type { FormState } from "@/lib/validation";

const outcome = (status: string, sentText: string) =>
  status === "SENT" ? sentText : "Email isn't set up yet, so it was written to the email log instead of being sent.";

/** Emails one waiting guest that seats are free, and marks them as contacted. */
export async function emailWaitlistAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const w = await db.festivalInterest.findUnique({ where: { id }, include: { user: { select: { email: true } } } });
  if (!w) return { message: "This waitlist entry no longer exists." };
  const res = await emailWaitlistSeats(id);
  if (!res.ok) return { message: `The email failed: ${res.error ?? "unknown error"}. Check Admin → Emails.` };
  await db.festivalInterest.update({ where: { id }, data: { status: "CONTACTED" } });
  await audit(admin.id, "waitlist.emailed", "Festival", w.festivalId, { id, to: w.user.email, status: res.status });
  revalidatePath("/admin/waitlist");
  return { ok: true, message: outcome(res.status, `Emailed ${w.user.email} and marked as contacted.`) };
}

export async function sendRemindersAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const festivalId = String(form.get("festivalId") ?? "");
  if (form.get("confirm") !== "on") return { message: "Tick the box to confirm you want to email every guest." };
  const r = await sendFestivalReminders(festivalId);
  await audit(admin.id, "festival.reminders_sent", "Festival", festivalId, r);
  revalidatePath(`/admin/festivals/${festivalId}`);
  if (!r.total) return { ok: true, message: "Every confirmed guest has already had a reminder (or there are no upcoming bookings)." };
  const setup = emailSetup();
  const done = `${r.sent} reminder${r.sent === 1 ? "" : "s"} ${setup.ready ? "sent" : "written to the email log (email isn't set up yet)"}`;
  return r.failed ? { message: `${done}; ${r.failed} failed. See Admin → Emails.` } : { ok: true, message: `${done}.` };
}

export async function resendEmailAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const res = await resendLoggedEmail(id);
  await audit(admin.id, "email.resent", "EmailLog", id, { status: res.status });
  revalidatePath("/admin/emails");
  if (!res.ok) return { message: `Sending failed again: ${res.error ?? "unknown error"}.` };
  return { ok: true, message: outcome(res.status, "Sent again.") };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function sendTestEmailAction(_state: FormState, _form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await emailTest(admin.email, admin.name);
  await audit(admin.id, "email.test", "EmailLog", res.logId, { status: res.status });
  revalidatePath("/admin/emails");
  if (!res.ok) return { message: `The test failed: ${res.error ?? "unknown error"}.` };
  return { ok: true, message: outcome(res.status, `Test sent to ${admin.email}. Check your inbox (and spam folder).`) };
}
