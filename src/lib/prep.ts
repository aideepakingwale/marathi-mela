// Kitchen planning maths: guests per offering -> portions per dish -> ingredient quantities.
// Pure functions so they can be unit tested.

/** Which ticket offering feeds which menu section. A ticket with no offering counts as the main thali. */
export const SECTION_FED_BY: Record<string, string> = {
  LUNCH: "LUNCH", SWEETS: "LUNCH", DRINKS: "LUNCH", NONVEG: "NONVEG", FASTING: "FASTING", BREAKFAST: "BREAKFAST", CHAAT: "CHAAT",
};

export type PrepTicket = { id: string; offering: string | null; portionFactor: number };
export type PrepLine = { ticketTypeId: string; quantity: number };
export type PrepDish = {
  id: string; name: string; section: string; portionsPerGuest: number; included: boolean;
  recipe: { ingredientId: string; ingredientName: string; unit: string; pricePence: number; quantity: number }[];
};

/** Eaters per offering, weighting children by their portion factor. */
export function eatersByOffering(tickets: PrepTicket[], lines: PrepLine[]): Record<string, number> {
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const out: Record<string, number> = {};
  for (const l of lines) {
    const t = byId.get(l.ticketTypeId);
    if (!t) continue;
    const key = t.offering ?? "LUNCH";
    out[key] = (out[key] ?? 0) + l.quantity * t.portionFactor;
  }
  return out;
}

export function planPortions(dishes: PrepDish[], eaters: Record<string, number>, refillFactor: number) {
  return dishes.map((d) => {
    const own = eaters[SECTION_FED_BY[d.section] ?? d.section];
    // Dishes sold separately on the day (e.g. chaat) have no ticket of their own: plan them from the main
    // thali guests, reading portionsPerGuest as expected uptake (0.3 = about 30% of guests buy one).
    const guests = own ?? (d.included ? 0 : eaters.LUNCH ?? 0);
    // Unlimited refills apply to dishes included in the ticket; paid extras are one portion each.
    const factor = d.included ? refillFactor : 1;
    const portions = Math.ceil(guests * d.portionsPerGuest * factor);
    return { ...d, guests, portions };
  });
}

export type ShoppingRow = { ingredientId: string; name: string; unit: string; amount: number; display: string; costPence: number };

/** Total ingredients for the planned portions, with a buffer for trimming and waste. */
export function shoppingList(planned: (PrepDish & { portions: number })[], bufferPct = 10): ShoppingRow[] {
  const m = new Map<string, { name: string; unit: string; qty: number; pricePence: number }>();
  for (const d of planned) {
    for (const r of d.recipe) {
      const cur = m.get(r.ingredientId) ?? { name: r.ingredientName, unit: r.unit, qty: 0, pricePence: r.pricePence };
      cur.qty += r.quantity * d.portions;
      m.set(r.ingredientId, cur);
    }
  }
  const k = 1 + bufferPct / 100;
  return [...m.entries()]
    .map(([ingredientId, v]) => {
      const raw = Math.round(v.qty * k * 1000) / 1000; // grams, millilitres or pieces; rounding removes float noise before ceil
      const amount = v.unit === "EACH" ? Math.ceil(raw) : Math.ceil(raw / 10) / 100; // kg or litres, to 2 dp
      const display = v.unit === "EACH" ? `${amount} pcs` : `${amount.toFixed(2)} ${v.unit === "LITRE" ? "L" : "kg"}`;
      return { ingredientId, name: v.name, unit: v.unit, amount, display, costPence: Math.round(amount * v.pricePence) };
    })
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.costPence - a.costPence);
}
