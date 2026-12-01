import { describe, expect, it } from "vitest";
import { balanceOf, expiryDate, lifetimeEarned, nextTier, pointsEarned, redeemablePoints, tierFor, type SchemeRules } from "@/lib/loyalty-math";

const rules: SchemeRules = { enabled: true, pointsPerPound: 10, pointValuePence: 1, minRedeemPoints: 200, maxRedeemPercent: 50, expiryMonths: 12 };
const tiers = [
  { id: "t1", name: "Mitra", minLifetimePoints: 0, multiplier: 1 },
  { id: "t3", name: "Rasik", minLifetimePoints: 4000, multiplier: 1.25 },
  { id: "t2", name: "Sakha", minLifetimePoints: 1500, multiplier: 1.1 },
];

describe("loyalty", () => {
  it("earns points on the amount paid with the tier multiplier", () => {
    expect(pointsEarned(6000, rules)).toBe(600);
    expect(pointsEarned(6050, rules, 1.25)).toBe(756);
    expect(pointsEarned(0, rules)).toBe(0);
    expect(pointsEarned(6000, { ...rules, enabled: false })).toBe(0);
  });

  it("limits redemption by balance, minimum and the order cap", () => {
    expect(redeemablePoints(500, 400, 10000, rules).error).toMatch(/400 points/);
    expect(redeemablePoints(100, 400, 10000, rules).error).toMatch(/at least 200/);
    expect(redeemablePoints(400, 400, 10000, rules)).toEqual({ points: 400, valuePence: 400 });
    expect(redeemablePoints(9000, 9000, 10000, rules)).toEqual({ points: 5000, valuePence: 5000 });
  });

  it("finds the current and next tier", () => {
    expect(tierFor(0, tiers)?.name).toBe("Mitra");
    expect(tierFor(1500, tiers)?.name).toBe("Sakha");
    expect(tierFor(9999, tiers)?.name).toBe("Rasik");
    expect(nextTier(1600, tiers)?.name).toBe("Rasik");
    expect(nextTier(5000, tiers)).toBeNull();
  });

  it("ignores expired points in the balance", () => {
    const now = new Date("2027-06-01");
    const entries = [
      { points: 100, expiresAt: new Date("2027-01-01") },
      { points: 600, expiresAt: new Date("2028-01-01") },
      { points: -200, expiresAt: null },
    ];
    expect(balanceOf(entries, now)).toBe(400);
    expect(balanceOf([{ points: -50, expiresAt: null }], now)).toBe(0);
  });

  it("counts lifetime points net of reversals", () => {
    expect(lifetimeEarned([{ points: 100, kind: "WELCOME" }, { points: 600, kind: "EARN" }, { points: -200, kind: "REDEEM" }, { points: -600, kind: "REVERSE" }])).toBe(100);
  });

  it("sets an expiry date", () => {
    expect(expiryDate(rules, new Date("2027-01-15T00:00:00Z"))?.toISOString().slice(0, 7)).toBe("2028-01");
    expect(expiryDate({ ...rules, expiryMonths: 0 })).toBeNull();
  });
});
