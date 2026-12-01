// Offer designer rules, kept pure so they can be unit tested.
import { formatPence } from "./money";

export type OfferRule = {
  id: string; name: string; code: string | null; kind: string; value: number; festivalId: string | null;
  minSeats: number; minSubtotalPence: number; maxDiscountPence: number | null; validFrom: Date | null; validUntil: Date | null;
  bookBeforeDays: number | null; newCustomersOnly: boolean; maxUses: number | null; maxUsesPerUser: number; active: boolean;
};

export type OfferContext = {
  festivalId: string; festivalStartsAt: Date; seats: number; subtotalPence: number; now?: Date;
  userPastBookings: number; userUsesOfOffer: number; totalUsesOfOffer: number;
};

export type OfferResult = { ok: true; discountPence: number } | { ok: false; reason: string };

export function offerDiscount(o: OfferRule, ctx: OfferContext): OfferResult {
  const now = ctx.now ?? new Date();
  if (!o.active) return { ok: false, reason: "This offer has ended" };
  if (o.festivalId && o.festivalId !== ctx.festivalId) return { ok: false, reason: "This code isn't valid for this festival" };
  if (o.validFrom && now < o.validFrom) return { ok: false, reason: "This offer hasn't started yet" };
  if (o.validUntil && now > o.validUntil) return { ok: false, reason: "This offer has ended" };
  if (o.bookBeforeDays !== null && ctx.festivalStartsAt.getTime() - now.getTime() < o.bookBeforeDays * 86_400_000)
    return { ok: false, reason: `Early-bird price ends ${o.bookBeforeDays} days before the festival` };
  if (ctx.seats < o.minSeats) return { ok: false, reason: `Book at least ${o.minSeats} seats to use this offer` };
  if (ctx.subtotalPence < o.minSubtotalPence)
    return { ok: false, reason: `Spend at least ${formatPence(o.minSubtotalPence)} to use this offer (your order is ${formatPence(ctx.subtotalPence)})` };
  if (o.newCustomersOnly && ctx.userPastBookings > 0) return { ok: false, reason: "This offer is for first bookings only" };
  if (o.maxUses !== null && ctx.totalUsesOfOffer >= o.maxUses) return { ok: false, reason: "This offer has been fully used" };
  if (ctx.userUsesOfOffer >= o.maxUsesPerUser) return { ok: false, reason: "You've already used this offer" };

  let d = 0;
  if (o.kind === "PERCENT") d = Math.floor((ctx.subtotalPence * Math.min(100, o.value)) / 100);
  else if (o.kind === "FIXED") d = o.value;
  else if (o.kind === "PER_SEAT") d = o.value * ctx.seats;
  if (o.maxDiscountPence !== null) d = Math.min(d, o.maxDiscountPence);
  d = Math.max(0, Math.min(d, ctx.subtotalPence));
  return d > 0 ? { ok: true, discountPence: d } : { ok: false, reason: "This offer gives no discount on this order" };
}

/** The best automatic offer, or the entered code if it beats it. Offers don't stack. */
export function chooseOffer(
  candidates: { offer: OfferRule; result: OfferResult }[],
  code: string | null,
): { offer: OfferRule; discountPence: number } | { error: string } | null {
  let best: { offer: OfferRule; discountPence: number } | null = null;
  for (const c of candidates) {
    if (c.offer.code) continue;
    if (c.result.ok && (!best || c.result.discountPence > best.discountPence)) best = { offer: c.offer, discountPence: c.result.discountPence };
  }
  if (code) {
    const coded = candidates.find((c) => c.offer.code?.toUpperCase() === code.toUpperCase());
    if (!coded) return { error: "That code isn't recognised" };
    if (!coded.result.ok) return { error: coded.result.reason };
    if (!best || coded.result.discountPence >= best.discountPence) return { offer: coded.offer, discountPence: coded.result.discountPence };
  }
  return best;
}
