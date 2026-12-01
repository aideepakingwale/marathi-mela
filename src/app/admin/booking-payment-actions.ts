"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";
import { releaseBooking, settleRefundPoints } from "@/lib/bookings";
import { emailBookingRefunded } from "@/lib/notify";
import { checkStripeKeys, getPaymentConfig, simulatedAllowed, stripeClient } from "@/lib/payments";
import { fieldErrors, paymentConfigSchema, type FormState } from "@/lib/validation";

/* ---------- Bookings ---------- */
export async function toggleCheckInAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const b = await db.booking.findUniqueOrThrow({ where: { id } });
  if (b.status !== "CONFIRMED") return;
  await db.booking.update({ where: { id }, data: { checkedInAt: b.checkedInAt ? null : new Date() } });
  await audit(admin.id, b.checkedInAt ? "booking.check_in_undone" : "booking.checked_in", "Booking", id);
  revalidatePath("/admin/bookings");
}

export async function adminCancelPendingAction(form: FormData) {
  const admin = await requireAdmin();
  await releaseBooking(String(form.get("id")), "CANCELLED", admin.id);
  revalidatePath("/admin/bookings");
}

/** Refunds a confirmed booking in full. Stripe bookings are refunded through Stripe; test bookings are just marked. */
export async function refundBookingAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  if (form.get("confirm") !== "on") return { message: "Tick the box to confirm the refund." };
  const b = await db.booking.findUnique({ where: { id } });
  if (!b || b.status !== "CONFIRMED") return { message: "Only confirmed bookings can be refunded." };
  if (b.paymentProvider === "STRIPE") {
    const client = await stripeClient();
    if (!client || !b.paymentRef) return { message: "Stripe isn't configured, so this refund can't be sent. Refund it in the Stripe dashboard." };
    try {
      const session = await client.stripe.checkout.sessions.retrieve(b.paymentRef);
      const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
      if (!pi) return { message: "No payment found for this booking in Stripe." };
      await client.stripe.refunds.create({ payment_intent: pi, metadata: { bookingId: b.id, reference: b.reference } }, { idempotencyKey: `refund-${b.id}` });
    } catch (e) {
      console.error("refund failed", e);
      return { message: "Stripe refused the refund. Check the Stripe dashboard." };
    }
  }
  await db.booking.update({ where: { id }, data: { status: "REFUNDED" } });
  await settleRefundPoints(id);
  await audit(admin.id, "booking.refunded", "Booking", id, { total: b.totalPence, provider: b.paymentProvider });
  const mail = await emailBookingRefunded(id);
  revalidatePath("/admin/bookings");
  return mail.ok
    ? { ok: true, message: `Refunded ${b.reference}. The seats are free again${mail.status === "SENT" ? " and the guest has been emailed" : ""}.` }
    : { ok: true, message: `Refunded ${b.reference}. The seats are free again, but the email to the guest failed: resend it from Admin → Emails.` };
}

/* ---------- Payment configuration ---------- */
export async function savePaymentConfigAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = paymentConfigSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const current = await getPaymentConfig();

  if (d.provider === "SIMULATED" && !simulatedAllowed()) return { errors: { provider: "Test payments are switched off on the live site" } };
  const keyError = checkStripeKeys(d.mode, d);
  if (keyError) return { message: keyError };
  if (d.provider === "STRIPE") {
    if (!d.publishableKey && !current.publishableKey) return { errors: { publishableKey: "Enter the publishable key" } };
    if (!d.secretKey && !current.secretKeyEnc) return { errors: { secretKey: "Enter the secret key" } };
    if (!d.webhookSecret && !current.webhookSecretEnc) return { errors: { webhookSecret: "Enter the webhook signing secret" } };
    if (!d.publishableKey && current.publishableKey && !current.publishableKey.startsWith(d.mode === "LIVE" ? "pk_live_" : "pk_test_"))
      return { message: "The saved keys are for the other mode. Enter keys for this mode." };
  }

  await db.paymentConfig.update({
    where: { id: 1 },
    data: {
      provider: d.provider,
      mode: d.mode,
      bookingFeePence: d.bookingFee,
      pricesIncludeVat: d.pricesIncludeVat,
      vatNumber: d.vatNumber ?? null,
      holdMinutes: d.holdMinutes,
      updatedById: admin.id,
      ...(d.publishableKey ? { publishableKey: d.publishableKey } : {}),
      // Secrets are encrypted before storing and never sent back to the browser.
      ...(d.secretKey ? { secretKeyEnc: encryptSecret(d.secretKey), secretKeyLast4: d.secretKey.slice(-4) } : {}),
      ...(d.webhookSecret ? { webhookSecretEnc: encryptSecret(d.webhookSecret) } : {}),
    },
  });
  await audit(admin.id, "payments.config_updated", "PaymentConfig", "1", {
    provider: d.provider, mode: d.mode, fee: d.bookingFee, secretChanged: !!d.secretKey, webhookChanged: !!d.webhookSecret,
  });
  revalidatePath("/admin/payments");
  return { ok: true, message: d.provider === "STRIPE" ? `Saved. Stripe ${d.mode.toLowerCase()} mode is on.` : "Saved. Test payments are on: no money is taken." };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function testStripeAction(_state: FormState, _form: FormData): Promise<FormState> {
  await requireAdmin();
  const client = await stripeClient();
  if (!client) return { message: "Choose Stripe and save your keys first." };
  try {
    // Works with restricted keys that only have Checkout access.
    await client.stripe.checkout.sessions.list({ limit: 1 });
    const cfg = await getPaymentConfig();
    return { ok: true, message: `Connected. Stripe accepted the ${cfg.mode === "LIVE" ? "live" : "test"} secret key.` };
  } catch {
    return { message: "Stripe rejected the secret key. Check it in the Stripe dashboard." };
  }
}

export async function clearStripeKeysAction() {
  const admin = await requireAdmin();
  await db.paymentConfig.update({
    where: { id: 1 },
    data: { provider: simulatedAllowed() ? "SIMULATED" : "STRIPE", publishableKey: null, secretKeyEnc: null, secretKeyLast4: null, webhookSecretEnc: null, updatedById: admin.id },
  });
  await audit(admin.id, "payments.keys_cleared", "PaymentConfig", "1");
  revalidatePath("/admin/payments");
}
