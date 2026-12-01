import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { bookingReference } from "./crypto";
import { BookingError, bookingWindowState, isActiveBooking, priceBooking, seatsTaken, soldByTicket } from "./pricing";
import { appUrl, getPaymentConfig, simulatedAllowed, stripeClient } from "./payments";
import { chooseOffer, offerDiscount } from "./offers";
import { balanceOf, redeemablePoints } from "./loyalty-math";
import { earnForBooking, getScheme, returnRedeemedPoints, reverseEarnedPoints } from "./loyalty";
import { audit } from "./audit";
import { emailBookingConfirmed } from "./notify";
import { canResume, resumeStep } from "./checkout-resume";

export { BookingError };

type CreateInput = {
  userId: string;
  userEmail: string;
  festivalId: string;
  sittingId: string;
  items: { ticketTypeId: string; quantity: number }[];
  phone: string;
  allergyNotes?: string;
  promoCode?: string;
  redeemPoints?: number;
  interests?: string[];
};

/** Seats still free in a sitting right now. */
export async function seatsLeft(sittingId: string, capacity: number, tx: Prisma.TransactionClient = db) {
  const active = await tx.booking.findMany({
    where: { sittingId, status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } },
    select: { seats: true, status: true, holdExpiresAt: true },
  });
  return Math.max(0, capacity - seatsTaken(active));
}

/**
 * Creates an unpaid booking that holds seats. Prices, offers and points are all worked
 * out on the server from the database. Seat, offering, offer and points checks run in one
 * serializable transaction, retried on conflict, so two people can't take the last seat.
 */
export async function createPendingBooking(input: CreateInput) {
  const cfg = await getPaymentConfig();
  if (cfg.provider === "SIMULATED" && !simulatedAllowed()) throw new BookingError("Online payment is not set up yet. Please try again later.");
  if (cfg.provider === "STRIPE" && !cfg.secretKeyEnc) throw new BookingError("Online payment is not set up yet. Please try again later.");

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(
        async (tx) => {
          const now = new Date();
          const festival = await tx.festival.findUnique({
            where: { id: input.festivalId },
            include: { ticketTypes: true, sittings: { where: { id: input.sittingId } }, menuItems: { select: { id: true } } },
          });
          if (!festival) throw new BookingError("Festival not found");
          const window = bookingWindowState(festival);
          if (window !== "OPEN") throw new BookingError(window === "NOT_YET" ? "Booking has not opened yet" : "Booking is closed for this festival");
          const sitting = festival.sittings[0];
          if (!sitting) throw new BookingError("Choose a sitting");

          // Offering limits (e.g. 25 non-veg portions) across the festival.
          const lines = await tx.bookingLine.findMany({
            where: { ticketType: { festivalId: festival.id, capacity: { not: null } }, booking: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } } },
            select: { ticketTypeId: true, quantity: true, booking: { select: { status: true, holdExpiresAt: true } } },
          });
          const priced = priceBooking(festival.ticketTypes, input.items, {
            maxTicketsPerBooking: festival.maxTicketsPerBooking,
            bookingFeePence: 0,
            soldByTicket: soldByTicket(lines, now),
          });
          const left = await seatsLeft(sitting.id, sitting.capacity, tx);
          if (priced.seats > left) throw new BookingError(left === 0 ? "Sorry, this sitting is full" : `Only ${left} seat${left === 1 ? "" : "s"} left in this sitting`);

          // Offers: best automatic offer, or the code if it's better. One offer per booking.
          const offers = await tx.offer.findMany({
            where: { active: true, OR: [{ festivalId: null }, { festivalId: festival.id }], ...(input.promoCode ? {} : { code: null }) },
            include: { bookings: { where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } }, select: { userId: true, status: true, holdExpiresAt: true } } },
          });
          const pastBookings = await tx.booking.count({ where: { userId: input.userId, status: "CONFIRMED" } });
          const choice = chooseOffer(
            offers.map((o) => {
              const used = o.bookings.filter((b) => isActiveBooking(b, now));
              return {
                offer: o,
                result: offerDiscount(o, {
                  festivalId: festival.id, festivalStartsAt: festival.startsAt, seats: priced.seats, subtotalPence: priced.subtotalPence, now,
                  userPastBookings: pastBookings, userUsesOfOffer: used.filter((b) => b.userId === input.userId).length, totalUsesOfOffer: used.length,
                }),
              };
            }),
            input.promoCode?.trim() || null,
          );
          if (choice && "error" in choice) throw new BookingError(choice.error);
          const discountPence = choice ? choice.discountPence : 0;

          // Loyalty points, checked against the balance inside the transaction.
          let points = { points: 0, valuePence: 0 } as { points: number; valuePence: number; error?: string };
          if (input.redeemPoints && input.redeemPoints > 0) {
            const scheme = await getScheme(tx);
            const entries = await tx.loyaltyEntry.findMany({ where: { userId: input.userId }, select: { points: true, expiresAt: true } });
            points = redeemablePoints(input.redeemPoints, balanceOf(entries, now), priced.subtotalPence - discountPence, scheme);
            if (points.error) throw new BookingError(points.error);
          }

          const afterDiscounts = priced.subtotalPence - discountPence - points.valuePence;
          const feePence = afterDiscounts > 0 ? cfg.bookingFeePence : 0;
          const holdMinutes = cfg.provider === "STRIPE" ? Math.max(cfg.holdMinutes, 32) : cfg.holdMinutes; // Stripe sessions last 30+ minutes

          const booking = await tx.booking.create({
            data: {
              reference: bookingReference(),
              userId: input.userId,
              festivalId: festival.id,
              sittingId: sitting.id,
              status: "PENDING_PAYMENT",
              seats: priced.seats,
              subtotalPence: priced.subtotalPence,
              discountPence,
              offerId: choice && "offer" in choice ? choice.offer.id : null,
              pointsRedeemed: points.points,
              pointsValuePence: points.valuePence,
              feePence,
              totalPence: afterDiscounts + feePence,
              currency: cfg.currency,
              holdExpiresAt: new Date(now.getTime() + holdMinutes * 60_000),
              paymentProvider: afterDiscounts + feePence === 0 ? "FREE" : cfg.provider,
              phone: input.phone,
              allergyNotes: input.allergyNotes ?? null,
              lines: { create: priced.lines },
            },
            include: { lines: true, festival: true, sitting: true, offer: true },
          });
          if (points.points > 0) {
            await tx.loyaltyEntry.create({ data: { userId: input.userId, points: -points.points, kind: "REDEEM", bookingId: booking.id, note: `Used on ${booking.reference}` } });
          }
          // Dish interests ticked while booking (only dishes on this festival's menu).
          const valid = new Set(festival.menuItems.map((m) => m.id));
          for (const fmi of new Set(input.interests ?? [])) {
            if (!valid.has(fmi)) continue;
            await tx.dishInterest.upsert({
              where: { userId_festivalMenuItemId: { userId: input.userId, festivalMenuItemId: fmi } },
              update: {},
              create: { userId: input.userId, festivalMenuItemId: fmi },
            });
          }
          return booking;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      // P2034: write conflict or deadlock; P2002: duplicate reference. Both are safe to retry.
      if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2034" || e.code === "P2002") && attempt < 2) continue;
      throw e;
    }
  }
  throw new BookingError("The booking system is busy. Please try again.");
}

/**
 * Starts payment and returns the URL to send the customer to.
 * `fresh` opens a new Stripe checkout when an earlier one for this booking has closed.
 */
export async function startPayment(bookingId: string, customerEmail: string, fresh = false): Promise<string> {
  const booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { lines: true, festival: true } });
  if (booking.paymentProvider === "FREE") {
    await confirmBooking(booking.id, "FREE", 0, "free");
    return `/bookings/${booking.reference}?paid=1`;
  }
  if (booking.paymentProvider === "SIMULATED") return `/checkout/simulated/${booking.reference}`;

  const client = await stripeClient();
  if (!client) throw new BookingError("Online payment is not set up yet.");
  const cur = booking.currency.toLowerCase();
  const discounted = booking.discountPence + booking.pointsValuePence > 0;
  // Stripe line items can't be negative, so a discounted booking is sent as one line with the final amount.
  const lineItems = discounted
    ? [{ price_data: { currency: cur, unit_amount: booking.totalPence - booking.feePence, product_data: { name: `${booking.festival.title} – ${booking.seats} seat(s), discounts applied` } }, quantity: 1 }]
    : booking.lines.map((l) => ({ price_data: { currency: cur, unit_amount: l.unitPricePence, product_data: { name: `${l.name} – ${booking.festival.title}` } }, quantity: l.quantity }));
  if (booking.feePence > 0) lineItems.push({ price_data: { currency: cur, unit_amount: booking.feePence, product_data: { name: "Booking fee" } }, quantity: 1 });

  // Stripe needs a session to live between 30 minutes and 24 hours; end it just before our hold does.
  const expiresAt = Math.max(Math.floor((booking.holdExpiresAt?.getTime() ?? 0) / 1000) - 60, Math.floor(Date.now() / 1000) + 30 * 60 + 30);
  const session = await client.stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: customerEmail,
      client_reference_id: booking.id,
      line_items: lineItems,
      metadata: { bookingId: booking.id, reference: booking.reference },
      payment_intent_data: { metadata: { bookingId: booking.id, reference: booking.reference } },
      expires_at: expiresAt,
      success_url: `${appUrl()}/bookings/${booking.reference}?paid=1`,
      cancel_url: `${appUrl()}/bookings/${booking.reference}?cancelled=1`,
    },
    { idempotencyKey: fresh ? `checkout-${booking.id}-${Date.now()}` : `checkout-${booking.id}` },
  );
  // Hold the seats at least as long as the checkout stays open (a new checkout must last 30 minutes).
  const sessionEnds = new Date((session.expires_at + 60) * 1000);
  const hold = booking.holdExpiresAt && booking.holdExpiresAt > sessionEnds ? booking.holdExpiresAt : sessionEnds;
  await db.booking.update({ where: { id: booking.id }, data: { paymentRef: session.id, holdExpiresAt: hold } });
  if (!session.url) throw new BookingError("Payment could not be started");
  return session.url;
}

/**
 * For a guest coming back to an unpaid booking: returns where to send them.
 * An open Stripe checkout is reused, so they can't be charged twice; a closed one is replaced.
 */
export async function resumePayment(bookingId: string, customerEmail: string): Promise<string> {
  const booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
  const page = `/bookings/${booking.reference}`;
  if (booking.status === "CONFIRMED") return page;
  if (!canResume(booking)) throw new BookingError("The time to pay for this booking has run out, so the seats have been released. Please book again.");
  if (booking.paymentProvider !== "STRIPE" || !booking.paymentRef?.startsWith("cs_")) return startPayment(booking.id, customerEmail);

  const client = await stripeClient();
  if (!client) throw new BookingError("Online payment is not available right now. Please try again later.");
  const session = await client.stripe.checkout.sessions.retrieve(booking.paymentRef).catch(() => null);
  const step = resumeStep(session);
  if (step.kind === "reuse") return step.url;
  if (step.kind === "paid") {
    await confirmBooking(booking.id, session!.id, session!.amount_total ?? null, "stripe-resume");
    return `${page}?paid=1`;
  }
  if (step.kind === "waiting") return `${page}?paid=1`;
  return startPayment(booking.id, customerEmail, true);
}

/** Marks a booking paid and awards points. Safe to call more than once. A payment after the hold expired is honoured and flagged. */
export async function confirmBooking(bookingId: string, paymentRef: string, amountPence: number | null, actor = "payment") {
  const booking = await db.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return null;
  if (booking.status === "CONFIRMED") return booking;
  if (amountPence !== null && amountPence !== booking.totalPence) {
    await audit(null, "payment.amount_mismatch", "Booking", booking.id, { expected: booking.totalPence, got: amountPence });
  }
  const late = booking.status !== "PENDING_PAYMENT";
  const res = await db.booking.updateMany({ where: { id: booking.id, status: { not: "CONFIRMED" } }, data: { status: "CONFIRMED", paymentRef, holdExpiresAt: null } });
  if (!res.count) return booking; // another request confirmed it first
  if (late && booking.pointsRedeemed > 0) {
    // Points were handed back when the hold lapsed; take them again now that the booking stands.
    await db.loyaltyEntry.create({ data: { userId: booking.userId, points: -booking.pointsRedeemed, kind: "REDEEM", bookingId: booking.id, note: "Late payment" } });
  }
  await earnForBooking(booking);
  await audit(null, late ? "booking.confirmed_late" : "booking.confirmed", "Booking", booking.id, { paymentRef, actor, previous: booking.status });
  await emailBookingConfirmed(booking.id); // never throws; a failed email is logged and can be resent from Admin → Emails
  return db.booking.findUnique({ where: { id: booking.id } });
}

/** Releases seats of an unpaid booking and gives back any points used. */
export async function releaseBooking(bookingId: string, status: "CANCELLED" | "EXPIRED", actorId: string | null) {
  const res = await db.booking.updateMany({ where: { id: bookingId, status: "PENDING_PAYMENT" }, data: { status, holdExpiresAt: null } });
  if (res.count) {
    const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    await returnRedeemedPoints(b);
    await audit(actorId, `booking.${status.toLowerCase()}`, "Booking", bookingId);
  }
  return res.count > 0;
}

/** After a refund: points earned are taken back, points spent are returned. */
export async function settleRefundPoints(bookingId: string) {
  const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
  await reverseEarnedPoints(b);
  await returnRedeemedPoints(b);
}

/** Marks unpaid bookings whose hold has passed as expired and returns their points. */
export async function expireStaleHolds() {
  const stale = await db.booking.findMany({ where: { status: "PENDING_PAYMENT", holdExpiresAt: { lt: new Date() } }, select: { id: true } });
  for (const s of stale) await releaseBooking(s.id, "EXPIRED", null);
}

export { appUrl };
