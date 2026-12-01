import { describe, expect, it } from "vitest";
import { BookingError, isActiveBooking, priceBooking, seatsTaken, soldByTicket } from "@/lib/pricing";

const tickets = [
  { id: "adult", name: "Adult", kind: "ADMISSION", pricePence: 3000, maxPerBooking: 10, active: true },
  { id: "child", name: "Child", kind: "ADMISSION", pricePence: 1500, maxPerBooking: 10, active: true },
  { id: "upvas", name: "Upvas thali", kind: "ADMISSION", pricePence: 2200, maxPerBooking: 4, active: true, capacity: 15 },
  { id: "nonveg", name: "Non-veg add-on", kind: "ADDON", pricePence: 900, maxPerBooking: 10, active: true, capacity: 25 },
  { id: "old", name: "Old", kind: "ADMISSION", pricePence: 100, maxPerBooking: 10, active: false },
];
const opts = { maxTicketsPerBooking: 8, bookingFeePence: 50 };

describe("priceBooking", () => {
  it("adds up seats, add-ons and the fee", () => {
    const r = priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 2 }, { ticketTypeId: "child", quantity: 1 }, { ticketTypeId: "nonveg", quantity: 2 }], opts);
    expect(r.seats).toBe(3);
    expect(r.subtotalPence).toBe(2 * 3000 + 1500 + 2 * 900);
    expect(r.feePence).toBe(50);
    expect(r.totalPence).toBe(r.subtotalPence + 50);
  });

  it("merges repeated lines and ignores zero quantities", () => {
    const r = priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 1 }, { ticketTypeId: "adult", quantity: 2 }, { ticketTypeId: "child", quantity: 0 }], opts);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0].quantity).toBe(3);
  });

  it("rejects bad requests", () => {
    expect(() => priceBooking(tickets, [{ ticketTypeId: "nonveg", quantity: 1 }], opts)).toThrow(BookingError);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "old", quantity: 1 }], opts)).toThrow(/no longer available/);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 11 }], { ...opts, maxTicketsPerBooking: 20 })).toThrow(/at most 10/);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 5 }, { ticketTypeId: "child", quantity: 4 }], opts)).toThrow(/at most 8 seats/);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 1 }, { ticketTypeId: "nonveg", quantity: 2 }], opts)).toThrow(/Add-ons/);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 1.5 }], opts)).toThrow(/Invalid/);
  });

  it("enforces offering limits", () => {
    const sold = new Map([["upvas", 13], ["nonveg", 25]]);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "upvas", quantity: 3 }], { ...opts, soldByTicket: sold })).toThrow(/Only 2/);
    expect(priceBooking(tickets, [{ ticketTypeId: "upvas", quantity: 2 }], { ...opts, soldByTicket: sold }).seats).toBe(2);
    expect(() => priceBooking(tickets, [{ ticketTypeId: "adult", quantity: 1 }, { ticketTypeId: "nonveg", quantity: 1 }], { ...opts, soldByTicket: sold })).toThrow(/sold out/);
  });

  it("charges no fee on a free booking", () => {
    const free = [{ id: "f", name: "Free", kind: "ADMISSION", pricePence: 0, maxPerBooking: 5, active: true }];
    expect(priceBooking(free, [{ ticketTypeId: "f", quantity: 2 }], opts).totalPence).toBe(0);
  });
});

describe("capacity", () => {
  const now = new Date("2027-01-01T12:00:00Z");
  const later = new Date("2027-01-01T12:10:00Z");
  const earlier = new Date("2027-01-01T11:50:00Z");

  it("counts confirmed bookings and live holds only", () => {
    expect(isActiveBooking({ status: "CONFIRMED", holdExpiresAt: null }, now)).toBe(true);
    expect(isActiveBooking({ status: "PENDING_PAYMENT", holdExpiresAt: later }, now)).toBe(true);
    expect(isActiveBooking({ status: "PENDING_PAYMENT", holdExpiresAt: earlier }, now)).toBe(false);
    expect(isActiveBooking({ status: "CANCELLED", holdExpiresAt: null }, now)).toBe(false);
    expect(seatsTaken([
      { seats: 4, status: "CONFIRMED", holdExpiresAt: null },
      { seats: 2, status: "PENDING_PAYMENT", holdExpiresAt: later },
      { seats: 3, status: "PENDING_PAYMENT", holdExpiresAt: earlier },
      { seats: 5, status: "REFUNDED", holdExpiresAt: null },
    ], now)).toBe(6);
  });

  it("totals sold quantities per ticket", () => {
    const m = soldByTicket([
      { ticketTypeId: "upvas", quantity: 2, booking: { status: "CONFIRMED", holdExpiresAt: null } },
      { ticketTypeId: "upvas", quantity: 1, booking: { status: "EXPIRED", holdExpiresAt: null } },
      { ticketTypeId: "adult", quantity: 3, booking: { status: "PENDING_PAYMENT", holdExpiresAt: later } },
    ], now);
    expect(m.get("upvas")).toBe(2);
    expect(m.get("adult")).toBe(3);
  });
});
