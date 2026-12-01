import "server-only";
import { db } from "./db";
import { isActiveBooking } from "./pricing";
import { eatersByOffering, planPortions, shoppingList, type PrepDish, type PrepLine } from "./prep";

export type PrepBasis = "booked" | "capacity";

/**
 * Loads everything the kitchen needs for one festival.
 * - booked: confirmed bookings plus seats currently held at checkout
 * - capacity: every sitting full; limited offerings at their limit, the rest as the main adult ticket
 */
export async function loadPrep(festivalId: string, basis: PrepBasis, bufferPct = 10) {
  const festival = await db.festival.findUnique({
    where: { id: festivalId },
    include: {
      venue: true,
      sittings: true,
      ticketTypes: { orderBy: { sortOrder: "asc" }, include: { bookingLines: { select: { ticketTypeId: true, quantity: true, booking: { select: { status: true, holdExpiresAt: true, sittingId: true } } } } } },
      menuItems: {
        orderBy: [{ section: "asc" }, { sortOrder: "asc" }],
        include: { menuItem: { include: { recipeLines: { include: { ingredient: true } } } }, _count: { select: { interests: true } } },
      },
    },
  });
  if (!festival) return null;

  const tickets = festival.ticketTypes.map((t) => ({ id: t.id, name: t.name, kind: t.kind, offering: t.offering, portionFactor: t.portionFactor, capacity: t.capacity }));
  let lines: PrepLine[];
  if (basis === "booked") {
    lines = festival.ticketTypes.flatMap((t) => t.bookingLines.filter((l) => isActiveBooking(l.booking)).map((l) => ({ ticketTypeId: t.id, quantity: l.quantity })));
  } else {
    const seats = festival.sittings.reduce((s, x) => s + x.capacity, 0);
    lines = [];
    let seatsLeft = seats;
    for (const t of tickets) {
      if (t.capacity) {
        const q = t.kind === "ADMISSION" ? Math.min(t.capacity, seatsLeft) : t.capacity;
        lines.push({ ticketTypeId: t.id, quantity: q });
        if (t.kind === "ADMISSION") seatsLeft -= q;
      }
    }
    const main = tickets.find((t) => t.kind === "ADMISSION" && !t.capacity && t.portionFactor >= 1) ?? tickets.find((t) => t.kind === "ADMISSION" && !t.capacity);
    if (main && seatsLeft > 0) lines.push({ ticketTypeId: main.id, quantity: seatsLeft });
  }

  const headcount = lines.reduce((m, l) => m.set(l.ticketTypeId, (m.get(l.ticketTypeId) ?? 0) + l.quantity), new Map<string, number>());
  const eaters = eatersByOffering(tickets, lines);

  const dishes: (PrepDish & { nameMr: string | null; interest: number; diet: string })[] = festival.menuItems.map((m) => ({
    id: m.id,
    name: m.menuItem.name,
    nameMr: m.menuItem.nameMr,
    diet: m.menuItem.diet,
    section: m.section,
    portionsPerGuest: m.portionsPerGuest,
    included: m.included,
    interest: m._count.interests,
    recipe: m.menuItem.recipeLines.map((r) => ({ ingredientId: r.ingredientId, ingredientName: r.ingredient.name, unit: r.ingredient.unit, pricePence: r.ingredient.pricePence, quantity: r.quantity })),
  }));
  const planned = planPortions(dishes, eaters, festival.refillFactor) as (typeof dishes[number] & { guests: number; portions: number })[];
  const shopping = shoppingList(planned, bufferPct);
  const ingredientCost = shopping.reduce((s, r) => s + r.costPence, 0);

  return {
    festival,
    basis,
    bufferPct,
    tickets: tickets.map((t) => ({ ...t, count: headcount.get(t.id) ?? 0 })),
    eaters,
    planned,
    shopping,
    ingredientCost,
    missingRecipes: planned.filter((d) => d.recipe.length === 0).map((d) => d.name),
  };
}
