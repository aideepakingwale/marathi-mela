import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { stripeClient } from "@/lib/payments";
import { confirmBooking, releaseBooking, settleRefundPoints } from "@/lib/bookings";
import { audit } from "@/lib/audit";
import { emailBookingRefunded } from "@/lib/notify";

export const runtime = "nodejs";

/**
 * Stripe calls this after checkout. The signature is checked against the webhook
 * signing secret, and each event id is recorded so a retried event is applied once.
 */
export async function POST(req: Request) {
  const client = await stripeClient();
  if (!client?.webhookSecret) return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = client.stripe.webhooks.constructEvent(body, signature ?? "", client.webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await db.processedEvent.create({ data: { id: event.id, type: event.type } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({ received: true, duplicate: true });
    throw e;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object as Stripe.Checkout.Session;
        const bookingId = s.metadata?.bookingId ?? s.client_reference_id;
        if (bookingId && s.payment_status === "paid") await confirmBooking(bookingId, s.id, s.amount_total ?? null, "stripe");
        break;
      }
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const bookingId = s.metadata?.bookingId ?? s.client_reference_id;
        // Only the booking's current checkout counts: a guest who came back to pay may have been given a newer one.
        const current = bookingId ? await db.booking.findUnique({ where: { id: bookingId }, select: { paymentRef: true } }) : null;
        if (bookingId && (!current?.paymentRef || current.paymentRef === s.id)) await releaseBooking(bookingId, "EXPIRED", null);
        break;
      }
      case "charge.refunded": {
        const c = event.data.object as Stripe.Charge;
        const bookingId = c.metadata?.bookingId;
        if (bookingId && c.refunded) {
          const res = await db.booking.updateMany({ where: { id: bookingId, status: "CONFIRMED" }, data: { status: "REFUNDED" } });
          if (res.count) {
            await settleRefundPoints(bookingId);
            await audit(null, "booking.refunded", "Booking", bookingId, { charge: c.id });
            await emailBookingRefunded(bookingId);
          }
        }
        break;
      }
    }
  } catch (e) {
    // Let Stripe retry: remove the marker so the retried event is processed.
    await db.processedEvent.delete({ where: { id: event.id } }).catch(() => undefined);
    console.error("webhook handling failed", event.type, e);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
