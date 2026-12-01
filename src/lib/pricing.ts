// Pure booking maths, kept free of database calls so it can be unit tested.

export type TicketForPricing = { id: string; name: string; kind: string; pricePence: number; maxPerBooking: number; active: boolean; capacity?: number | null };
export type RequestedItem = { ticketTypeId: string; quantity: number };
export type PricedLine = { ticketTypeId: string; name: string; kind: string; quantity: number; unitPricePence: number; totalPence: number };

export class BookingError extends Error {}

export function priceBooking(
  tickets: TicketForPricing[],
  requested: RequestedItem[],
  opts: { maxTicketsPerBooking: number; bookingFeePence: number; soldByTicket?: Map<string, number> },
) {
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const merged = new Map<string, number>();
  for (const r of requested) {
    if (!Number.isInteger(r.quantity) || r.quantity < 0) throw new BookingError("Invalid quantity");
    if (r.quantity === 0) continue;
    merged.set(r.ticketTypeId, (merged.get(r.ticketTypeId) ?? 0) + r.quantity);
  }
  const lines: PricedLine[] = [];
  for (const [id, quantity] of merged) {
    const t = byId.get(id);
    if (!t || !t.active) throw new BookingError("One of the tickets is no longer available");
    if (quantity > t.maxPerBooking) throw new BookingError(`You can book at most ${t.maxPerBooking} × ${t.name}`);
    if (t.capacity !== null && t.capacity !== undefined) {
      const left = Math.max(0, t.capacity - (opts.soldByTicket?.get(id) ?? 0));
      if (quantity > left) throw new BookingError(left === 0 ? `${t.name} is sold out` : `Only ${left} × ${t.name} left`);
    }
    lines.push({ ticketTypeId: id, name: t.name, kind: t.kind, quantity, unitPricePence: t.pricePence, totalPence: t.pricePence * quantity });
  }
  const seats = lines.filter((l) => l.kind === "ADMISSION").reduce((s, l) => s + l.quantity, 0);
  const addons = lines.filter((l) => l.kind === "ADDON").reduce((s, l) => s + l.quantity, 0);
  if (seats < 1) throw new BookingError("Choose at least one seat");
  if (seats > opts.maxTicketsPerBooking) throw new BookingError(`You can book at most ${opts.maxTicketsPerBooking} seats at once`);
  if (addons > seats) throw new BookingError("Add-ons can't be more than the number of seats");
  const subtotalPence = lines.reduce((s, l) => s + l.totalPence, 0);
  const feePence = subtotalPence > 0 ? opts.bookingFeePence : 0;
  return { lines, seats, subtotalPence, feePence, totalPence: subtotalPence + feePence };
}

export type BookingForCapacity = { seats: number; status: string; holdExpiresAt: Date | null };

/** A booking counts against capacity if it's paid, or unpaid with its seat hold still running. */
export function isActiveBooking(b: { status: string; holdExpiresAt: Date | null }, now = new Date()): boolean {
  return b.status === "CONFIRMED" || (b.status === "PENDING_PAYMENT" && !!b.holdExpiresAt && b.holdExpiresAt > now);
}

/** Units sold per ticket type across active bookings. */
export function soldByTicket(lines: { ticketTypeId: string; quantity: number; booking: { status: string; holdExpiresAt: Date | null } }[], now = new Date()) {
  const m = new Map<string, number>();
  for (const l of lines) if (isActiveBooking(l.booking, now)) m.set(l.ticketTypeId, (m.get(l.ticketTypeId) ?? 0) + l.quantity);
  return m;
}

/** Seats held by confirmed bookings and by unpaid bookings whose hold has not expired. */
export function seatsTaken(bookings: BookingForCapacity[], now = new Date()): number {
  return bookings.reduce((sum, b) => {
    if (b.status === "CONFIRMED") return sum + b.seats;
    if (b.status === "PENDING_PAYMENT" && b.holdExpiresAt && b.holdExpiresAt > now) return sum + b.seats;
    return sum;
  }, 0);
}

export function bookingWindowState(
  f: { status: string; startsAt: Date; bookingOpensAt: Date | null; bookingClosesAt: Date | null },
  now = new Date(),
): "OPEN" | "NOT_YET" | "CLOSED" | "UNAVAILABLE" {
  if (f.status !== "PUBLISHED") return "UNAVAILABLE";
  if (f.bookingOpensAt && now < f.bookingOpensAt) return "NOT_YET";
  const closes = f.bookingClosesAt ?? f.startsAt;
  if (now >= closes) return "CLOSED";
  return "OPEN";
}

/** Raw ingredient cost of one portion, in pence (fractional). */
export function portionCostPence(lines: { quantity: number; ingredient: { unit: string; pricePence: number } }[]): number {
  return lines.reduce((s, l) => s + (l.ingredient.unit === "EACH" ? l.quantity : l.quantity / 1000) * l.ingredient.pricePence, 0);
}
