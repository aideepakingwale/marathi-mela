import { describe, expect, it } from "vitest";
import { eatersByOffering, planPortions, shoppingList, type PrepDish } from "@/lib/prep";

const tickets = [
  { id: "adult", offering: null, portionFactor: 1 },
  { id: "child", offering: "LUNCH", portionFactor: 0.5 },
  { id: "upvas", offering: "FASTING", portionFactor: 1 },
  { id: "nonveg", offering: "NONVEG", portionFactor: 1 },
];

describe("kitchen planning", () => {
  it("weights children and groups by offering", () => {
    const e = eatersByOffering(tickets, [
      { ticketTypeId: "adult", quantity: 40 }, { ticketTypeId: "child", quantity: 10 },
      { ticketTypeId: "upvas", quantity: 6 }, { ticketTypeId: "nonveg", quantity: 12 }, { ticketTypeId: "ghost", quantity: 99 },
    ]);
    expect(e).toEqual({ LUNCH: 45, FASTING: 6, NONVEG: 12 });
  });

  const dish = (id: string, section: string, portionsPerGuest: number, included: boolean, recipe: PrepDish["recipe"] = []): PrepDish => ({ id, name: id, section, portionsPerGuest, included, recipe });

  it("applies portions per guest and the refill factor to included dishes", () => {
    const planned = planPortions([
      dish("chapati", "LUNCH", 2, true), dish("modak", "SWEETS", 0.6, true),
      dish("mutton", "NONVEG", 1, false), dish("sabudana", "FASTING", 1, true), dish("misal", "BREAKFAST", 1, true), dish("bhel", "CHAAT", 0.3, false),
    ], { LUNCH: 45, NONVEG: 12, FASTING: 6 }, 1.3);
    const p = Object.fromEntries(planned.map((d) => [d.id, d.portions]));
    expect(p).toEqual({ chapati: 117, modak: 36, mutton: 12, sabudana: 8, misal: 0, bhel: 14 });
  });

  it("builds a shopping list in kg, litres and pieces with a buffer", () => {
    const list = shoppingList([
      { ...dish("varan", "LUNCH", 1, true, [
        { ingredientId: "dal", ingredientName: "Toor dal", unit: "KG", pricePence: 300, quantity: 50 },
        { ingredientId: "ghee", ingredientName: "Ghee", unit: "LITRE", pricePence: 1200, quantity: 5 },
      ]), portions: 100 },
      { ...dish("bhaji", "LUNCH", 1, true, [
        { ingredientId: "dal", ingredientName: "Toor dal", unit: "KG", pricePence: 300, quantity: 10 },
        { ingredientId: "lemon", ingredientName: "Lemon", unit: "EACH", pricePence: 25, quantity: 0.25 },
      ]), portions: 100 },
    ], 10);
    const byId = Object.fromEntries(list.map((r) => [r.ingredientId, r]));
    expect(byId.dal.amount).toBe(6.6); // (5000 g + 1000 g) × 1.1
    expect(byId.dal.display).toBe("6.60 kg");
    expect(byId.dal.costPence).toBe(1980);
    expect(byId.ghee.display).toBe("0.55 L");
    expect(byId.lemon.display).toBe("28 pcs");
    expect(list[0].ingredientId).toBe("dal"); // most expensive first
  });
});
