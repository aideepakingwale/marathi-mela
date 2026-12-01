import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { balanceOf, expiryDate, lifetimeEarned, nextTier, pointsEarned, tierFor } from "./loyalty-math";

export async function getScheme(tx: Prisma.TransactionClient = db) {
  return (await tx.loyaltyScheme.findUnique({ where: { id: 1 } })) ?? (await tx.loyaltyScheme.create({ data: { id: 1 } }));
}

export async function memberSummary(userId: string, tx: Prisma.TransactionClient = db) {
  const [scheme, tiers, entries] = await Promise.all([
    getScheme(tx),
    tx.loyaltyTier.findMany({ orderBy: { minLifetimePoints: "asc" } }),
    tx.loyaltyEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
  ]);
  const lifetime = lifetimeEarned(entries);
  return {
    scheme, tiers, entries,
    balance: balanceOf(entries),
    lifetime,
    tier: tierFor(lifetime, tiers),
    next: nextTier(lifetime, tiers),
  };
}

export async function grantWelcomeBonus(userId: string) {
  const scheme = await getScheme();
  if (!scheme.enabled || scheme.welcomeBonus <= 0) return;
  await db.loyaltyEntry.create({ data: { userId, points: scheme.welcomeBonus, kind: "WELCOME", note: "Welcome bonus", expiresAt: expiryDate(scheme) } });
}

/** Called when a booking is confirmed: earns points on what was paid. */
export async function earnForBooking(booking: { id: string; userId: string; totalPence: number; feePence: number }) {
  const { scheme, tier } = await memberSummary(booking.userId);
  const pts = pointsEarned(booking.totalPence - booking.feePence, scheme, tier?.multiplier ?? 1);
  if (pts <= 0) return 0;
  await db.$transaction([
    db.loyaltyEntry.create({ data: { userId: booking.userId, points: pts, kind: "EARN", bookingId: booking.id, expiresAt: expiryDate(scheme), note: tier ? `${tier.name} ×${tier.multiplier}` : null } }),
    db.booking.update({ where: { id: booking.id }, data: { pointsEarned: pts } }),
  ]);
  return pts;
}

/** Gives back points spent on a booking that was cancelled, expired or refunded. */
export async function returnRedeemedPoints(booking: { id: string; userId: string; pointsRedeemed: number }) {
  if (booking.pointsRedeemed <= 0) return;
  const already = await db.loyaltyEntry.findFirst({ where: { bookingId: booking.id, kind: "RETURN" } });
  if (already) return;
  const scheme = await getScheme();
  await db.loyaltyEntry.create({ data: { userId: booking.userId, points: booking.pointsRedeemed, kind: "RETURN", bookingId: booking.id, expiresAt: expiryDate(scheme), note: "Points returned" } });
}

/** Takes back points earned on a refunded booking. */
export async function reverseEarnedPoints(booking: { id: string; userId: string; pointsEarned: number }) {
  if (booking.pointsEarned <= 0) return;
  const already = await db.loyaltyEntry.findFirst({ where: { bookingId: booking.id, kind: "REVERSE" } });
  if (already) return;
  await db.loyaltyEntry.create({ data: { userId: booking.userId, points: -booking.pointsEarned, kind: "REVERSE", bookingId: booking.id, note: "Booking refunded" } });
}
