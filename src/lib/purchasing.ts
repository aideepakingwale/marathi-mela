// Stock and purchasing maths, kept pure so it can be unit tested.
// Quantities are in the ingredient's own unit: kg (KG), litres (LITRE) or pieces (EACH).

export const UNIT_SHORT: Record<string, string> = { KG: "kg", LITRE: "L", EACH: "pcs" };

/** Rounds away floating-point noise: 3 decimals for kg and litres, whole numbers for pieces. */
export function roundQty(n: number, unit: string) {
  return unit === "EACH" ? Math.round(n) : Math.round(n * 1000) / 1000;
}

export function formatQty(n: number, unit: string) {
  const v = roundQty(n, unit);
  return unit === "EACH" ? `${v} ${UNIT_SHORT[unit]}` : `${v.toFixed(2)} ${UNIT_SHORT[unit] ?? unit}`;
}

export type StockStatus = "OUT" | "LOW" | "OK";
export function stockStatus(onHand: number, reorderLevel: number | null): StockStatus {
  if (onHand <= 0) return "OUT";
  if (reorderLevel !== null && onHand <= reorderLevel) return "LOW";
  return "OK";
}

export type MovementKind = "RECEIVE" | "USE" | "WASTE" | "COUNT" | "ADJUST";

/**
 * How a movement changes stock. RECEIVE adds, USE and WASTE take away, COUNT sets the stock to what
 * was counted on the shelf, ADJUST adds a signed amount. Stock never goes below zero.
 */
export function applyMovement(current: number, kind: MovementKind, qty: number, unit: string) {
  let target: number;
  if (kind === "RECEIVE") target = current + qty;
  else if (kind === "USE" || kind === "WASTE") target = current - qty;
  else if (kind === "COUNT") target = qty;
  else target = current + qty;
  const balance = roundQty(Math.max(0, target), unit);
  return { change: roundQty(balance - current, unit), balance, clamped: target < 0 };
}

export type NeedRow = {
  ingredientId: string; name: string; unit: string; pricePence: number; supplier: string | null;
  needed: number; onHand: number; packSize: number | null; packLabel: string | null; usedIn: string[];
};

export type PurchaseRow = NeedRow & { toBuy: number; packs: number | null; buyQty: number; costPence: number };

/** What to buy: the shortfall after stock, rounded up to whole packs, with cost. */
export function planPurchase(rows: NeedRow[]): PurchaseRow[] {
  return rows.map((r) => {
    const short = Math.max(0, r.needed - r.onHand);
    // Pieces always round up (27.2 lemons means buying 28); kg and litres keep 3 decimals.
    const toBuy = r.unit === "EACH" ? Math.ceil(short - 1e-9) : roundQty(short, r.unit);
    const packs = r.packSize && r.packSize > 0 && toBuy > 0 ? Math.ceil(roundQty(toBuy / r.packSize, "KG")) : null;
    const buyQty = packs !== null ? roundQty(packs * r.packSize!, r.unit) : r.unit === "EACH" ? Math.ceil(toBuy) : toBuy;
    return { ...r, toBuy, packs, buyQty, costPence: Math.round(buyQty * r.pricePence) };
  });
}

export type SupplierGroup = { supplier: string; rows: PurchaseRow[]; costPence: number };

/** Groups the purchase list by supplier (named suppliers A–Z, then "No supplier set"). */
export function groupBySupplier(rows: PurchaseRow[]): SupplierGroup[] {
  const NONE = "No supplier set";
  const m = new Map<string, PurchaseRow[]>();
  for (const r of rows) {
    const k = r.supplier?.trim() || NONE;
    m.set(k, [...(m.get(k) ?? []), r]);
  }
  return [...m.entries()]
    .sort(([a], [b]) => (a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b)))
    .map(([supplier, list]) => ({
      supplier,
      rows: list.sort((a, b) => b.costPence - a.costPence || a.name.localeCompare(b.name)),
      costPence: list.reduce((s, r) => s + r.costPence, 0),
    }));
}
