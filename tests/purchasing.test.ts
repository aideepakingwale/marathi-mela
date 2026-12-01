import { describe, expect, it } from "vitest";
import { applyMovement, formatQty, groupBySupplier, planPurchase, stockStatus, type NeedRow } from "@/lib/purchasing";

const row = (over: Partial<NeedRow>): NeedRow => ({
  ingredientId: "x", name: "Toor dal", unit: "KG", pricePence: 300, supplier: null,
  needed: 6.6, onHand: 0, packSize: null, packLabel: null, usedIn: [], ...over,
});

describe("purchase plan", () => {
  it("buys the shortfall after stock", () => {
    const [r] = planPurchase([row({ needed: 6.6, onHand: 2 })]);
    expect(r.toBuy).toBe(4.6);
    expect(r.buyQty).toBe(4.6);
    expect(r.costPence).toBe(1380);
  });

  it("buys nothing when stock covers it", () => {
    const [r] = planPurchase([row({ needed: 3, onHand: 5 })]);
    expect(r).toMatchObject({ toBuy: 0, buyQty: 0, costPence: 0, packs: null });
  });

  it("rounds up to whole packs", () => {
    const [r] = planPurchase([row({ needed: 26, onHand: 3, packSize: 10 })]);
    expect(r).toMatchObject({ toBuy: 23, packs: 3, buyQty: 30, costPence: 9000 });
  });

  it("does not add a pack for floating-point noise", () => {
    const [r] = planPurchase([row({ needed: 20.000000001, onHand: 0, packSize: 10 })]);
    expect(r.packs).toBe(2);
  });

  it("buys whole pieces", () => {
    const [r] = planPurchase([row({ unit: "EACH", pricePence: 25, needed: 27.2, onHand: 0 })]);
    expect(r.buyQty).toBe(28);
  });

  it("groups by supplier with subtotals, unnamed last", () => {
    const groups = groupBySupplier(planPurchase([
      row({ ingredientId: "a", name: "Rice", supplier: "Wing Yip", needed: 10, pricePence: 180 }),
      row({ ingredientId: "b", name: "Dal", supplier: null, needed: 2 }),
      row({ ingredientId: "c", name: "Ghee", supplier: "Asda", needed: 1, pricePence: 1200 }),
    ]));
    expect(groups.map((g) => g.supplier)).toEqual(["Asda", "Wing Yip", "No supplier set"]);
    expect(groups[1].costPence).toBe(1800);
  });
});

describe("stock movements", () => {
  it("receives, uses and wastes", () => {
    expect(applyMovement(2, "RECEIVE", 10, "KG")).toMatchObject({ change: 10, balance: 12 });
    expect(applyMovement(12, "USE", 4.5, "KG")).toMatchObject({ change: -4.5, balance: 7.5 });
    expect(applyMovement(7.5, "WASTE", 0.5, "KG")).toMatchObject({ change: -0.5, balance: 7 });
  });

  it("sets stock to the counted amount on a stock-take", () => {
    expect(applyMovement(7, "COUNT", 6.2, "KG")).toMatchObject({ change: -0.8, balance: 6.2 });
    expect(applyMovement(7, "COUNT", 9, "KG")).toMatchObject({ change: 2, balance: 9 });
  });

  it("never goes below zero, and says so", () => {
    expect(applyMovement(3, "USE", 5, "KG")).toEqual({ change: -3, balance: 0, clamped: true });
  });

  it("knows when stock is low or out", () => {
    expect(stockStatus(0, 2)).toBe("OUT");
    expect(stockStatus(2, 2)).toBe("LOW");
    expect(stockStatus(5, 2)).toBe("OK");
    expect(stockStatus(1, null)).toBe("OK");
  });

  it("formats quantities", () => {
    expect(formatQty(6.6, "KG")).toBe("6.60 kg");
    expect(formatQty(0.55, "LITRE")).toBe("0.55 L");
    expect(formatQty(28, "EACH")).toBe("28 pcs");
  });
});
