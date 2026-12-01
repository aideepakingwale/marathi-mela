import { describe, expect, it } from "vitest";
import { chooseOffer, offerDiscount, type OfferContext, type OfferRule } from "@/lib/offers";

const base: OfferRule = {
  id: "o", name: "Offer", code: null, kind: "PERCENT", value: 10, festivalId: null, minSeats: 1, minSubtotalPence: 0,
  maxDiscountPence: null, validFrom: null, validUntil: null, bookBeforeDays: null, newCustomersOnly: false, maxUses: null, maxUsesPerUser: 99, active: true,
};
const now = new Date("2026-12-01T12:00:00Z");
const ctx: OfferContext = {
  festivalId: "f1", festivalStartsAt: new Date("2027-01-16T11:00:00Z"), seats: 4, subtotalPence: 12000, now,
  userPastBookings: 0, userUsesOfOffer: 0, totalUsesOfOffer: 0,
};

describe("offerDiscount", () => {
  it("calculates each kind", () => {
    expect(offerDiscount(base, ctx)).toEqual({ ok: true, discountPence: 1200 });
    expect(offerDiscount({ ...base, kind: "FIXED", value: 500 }, ctx)).toEqual({ ok: true, discountPence: 500 });
    expect(offerDiscount({ ...base, kind: "PER_SEAT", value: 200 }, ctx)).toEqual({ ok: true, discountPence: 800 });
  });

  it("caps the discount and never goes below zero", () => {
    expect(offerDiscount({ ...base, maxDiscountPence: 1000 }, ctx)).toEqual({ ok: true, discountPence: 1000 });
    expect(offerDiscount({ ...base, kind: "FIXED", value: 99999 }, ctx)).toEqual({ ok: true, discountPence: 12000 });
  });

  it("applies the rules", () => {
    expect(offerDiscount({ ...base, active: false }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, festivalId: "other" }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, validUntil: new Date("2026-11-30") }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, validFrom: new Date("2026-12-02") }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, minSeats: 6 }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, minSubtotalPence: 15000 }, ctx).ok).toBe(false);
    expect(offerDiscount({ ...base, newCustomersOnly: true }, { ...ctx, userPastBookings: 1 }).ok).toBe(false);
    expect(offerDiscount({ ...base, maxUses: 5 }, { ...ctx, totalUsesOfOffer: 5 }).ok).toBe(false);
    expect(offerDiscount({ ...base, maxUsesPerUser: 1 }, { ...ctx, userUsesOfOffer: 1 }).ok).toBe(false);
  });

  it("handles the early-bird window", () => {
    expect(offerDiscount({ ...base, bookBeforeDays: 21 }, ctx).ok).toBe(true); // 46 days before
    expect(offerDiscount({ ...base, bookBeforeDays: 60 }, ctx).ok).toBe(false);
  });
});

describe("chooseOffer", () => {
  const auto10 = { ...base, id: "a10" };
  const auto15 = { ...base, id: "a15", value: 15 };
  const code20 = { ...base, id: "c20", code: "SWAGAT20", value: 20 };
  const code5 = { ...base, id: "c5", code: "SMALL", value: 5 };
  const c = (o: OfferRule) => ({ offer: o, result: offerDiscount(o, ctx) });

  it("picks the best automatic offer", () => {
    const r = chooseOffer([c(auto10), c(auto15), c(code20)], null);
    expect(r && "offer" in r && r.offer.id).toBe("a15");
  });

  it("uses a better code and keeps the better automatic offer otherwise", () => {
    const a = chooseOffer([c(auto10), c(code20)], "swagat20");
    expect(a && "offer" in a && a.offer.id).toBe("c20");
    const b = chooseOffer([c(auto10), c(code5)], "SMALL");
    expect(b && "offer" in b && b.offer.id).toBe("a10");
  });

  it("explains unknown or invalid codes", () => {
    expect(chooseOffer([c(auto10)], "NOPE")).toEqual({ error: "That code isn't recognised" });
    const expired = { ...code20, active: false };
    expect(chooseOffer([c(expired)], "SWAGAT20")).toEqual({ error: "This offer has ended" });
  });
});

describe("minimum purchase", () => {
  it("applies at exactly the minimum and refuses below it, saying how much to spend", () => {
    expect(offerDiscount({ ...base, minSubtotalPence: 12000 }, ctx).ok).toBe(true);
    const r = offerDiscount({ ...base, minSubtotalPence: 15000 }, ctx);
    expect(r).toEqual({ ok: false, reason: "Spend at least £150.00 to use this offer (your order is £120.00)" });
  });

  it("treats no minimum as 0", () => {
    expect(offerDiscount({ ...base, minSubtotalPence: 0 }, { ...ctx, subtotalPence: 100 }).ok).toBe(true);
  });
});
