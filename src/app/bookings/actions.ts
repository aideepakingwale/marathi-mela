"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { confirmBooking, releaseBooking } from "@/lib/bookings";
import { simulatedAllowed } from "@/lib/payments";

async function ownPending(reference: string) {
  const user = await requireUser();
  const booking = await db.booking.findUnique({ where: { reference } });
  if (!booking || booking.userId !== user.id) redirect("/account");
  return { user, booking };
}

export async function simulatePaymentAction(form: FormData) {
  const reference = String(form.get("reference") ?? "");
  const { booking } = await ownPending(reference);
  if (!simulatedAllowed() || booking.paymentProvider !== "SIMULATED") redirect(`/bookings/${reference}`);
  // A test payment after the hold expired only succeeds if seats are still free, as with a real late payment.
  if (booking.status === "PENDING_PAYMENT" && (!booking.holdExpiresAt || booking.holdExpiresAt > new Date())) {
    await confirmBooking(booking.id, `SIM-${Date.now()}`, booking.totalPence, "simulated");
  }
  redirect(`/bookings/${reference}?paid=1`);
}

export async function cancelPendingAction(form: FormData) {
  const reference = String(form.get("reference") ?? "");
  const { user, booking } = await ownPending(reference);
  await releaseBooking(booking.id, "CANCELLED", user.id);
  redirect(`/bookings/${reference}`);
}
