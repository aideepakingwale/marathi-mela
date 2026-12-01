import type { Prisma } from "@prisma/client";
import { BOOKING_STATUSES } from "./constants";

export type BookingFilter = { festival?: string; status?: string; q?: string };

/** Builds the admin booking filter from query parameters, ignoring anything unexpected. */
export function bookingWhere(f: BookingFilter): Prisma.BookingWhereInput {
  const where: Prisma.BookingWhereInput = {};
  if (f.festival) where.festivalId = f.festival;
  if (f.status && (BOOKING_STATUSES as readonly string[]).includes(f.status)) where.status = f.status;
  const q = f.q?.trim().slice(0, 100);
  if (q) where.OR = [{ reference: { contains: q, mode: "insensitive" } }, { user: { email: { contains: q, mode: "insensitive" } } }, { user: { name: { contains: q, mode: "insensitive" } } }, { phone: { contains: q.replace(/\s/g, "") } }];
  return where;
}
