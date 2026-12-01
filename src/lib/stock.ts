import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { loadPrep, type PrepBasis } from "./prep-data";
import { applyMovement, groupBySupplier, planPurchase, type MovementKind, type NeedRow } from "./purchasing";

type Tx = Prisma.TransactionClient;

/** Changes an ingredient's stock and writes the movement to the ledger, in one transaction. */
export async function recordMovement(
  tx: Tx,
  m: { ingredientId: string; kind: MovementKind; qty: number; note?: string | null; festivalId?: string | null; actorId?: string | null; costPence?: number | null },
) {
  // Lock the row first: two stock changes at the same moment would otherwise both read the old balance.
  await tx.$queryRaw`SELECT 1 FROM "Ingredient" WHERE "id" = ${m.ingredientId} FOR UPDATE`;
  const ing = await tx.ingredient.findUniqueOrThrow({ where: { id: m.ingredientId }, select: { stockOnHand: true, unit: true } });
  const { change, balance, clamped } = applyMovement(ing.stockOnHand, m.kind, m.qty, ing.unit);
  await tx.ingredient.update({ where: { id: m.ingredientId }, data: { stockOnHand: balance, stockUpdatedAt: new Date() } });
  await tx.stockMovement.create({
    data: {
      ingredientId: m.ingredientId, kind: m.kind, change, balanceAfter: balance, costPence: m.costPence ?? null,
      note: [m.note, clamped ? "more than was in stock; stock set to 0" : null].filter(Boolean).join(" · ") || null,
      festivalId: m.festivalId ?? null, actorId: m.actorId ?? null,
    },
  });
  return { change, balance, clamped };
}

/**
 * Raw materials for one or more festivals: each festival's dishes and portions (from bookings, or as if
 * sold out) times each dish's recipe, plus the waste buffer, totalled per ingredient and set against stock.
 */
export async function loadPurchasePlan(festivalIds: string[], basis: PrepBasis, bufferPct: number) {
  const preps = (await Promise.all(festivalIds.map((id) => loadPrep(id, basis, bufferPct)))).filter((p) => p !== null);
  const needed = new Map<string, number>();
  const usedIn = new Map<string, Set<string>>();
  const perFestival: { festivalId: string; title: string; amounts: Map<string, number> }[] = [];

  for (const p of preps) {
    const amounts = new Map<string, number>();
    for (const r of p.shopping) {
      needed.set(r.ingredientId, (needed.get(r.ingredientId) ?? 0) + r.amount);
      amounts.set(r.ingredientId, r.amount);
    }
    for (const d of p.planned) {
      if (d.portions <= 0) continue;
      for (const line of d.recipe) usedIn.set(line.ingredientId, (usedIn.get(line.ingredientId) ?? new Set()).add(d.name));
    }
    perFestival.push({ festivalId: p.festival.id, title: p.festival.title, amounts });
  }

  const ingredients = await db.ingredient.findMany({
    where: { id: { in: [...needed.keys()] } },
    select: { id: true, name: true, unit: true, pricePence: true, supplier: true, stockOnHand: true, packSize: true, packLabel: true },
  });
  const rows: NeedRow[] = ingredients.map((i) => ({
    ingredientId: i.id, name: i.name, unit: i.unit, pricePence: i.pricePence, supplier: i.supplier,
    needed: needed.get(i.id) ?? 0, onHand: i.stockOnHand, packSize: i.packSize, packLabel: i.packLabel,
    usedIn: [...(usedIn.get(i.id) ?? [])].sort(),
  }));
  const plan = planPurchase(rows);
  const eaters = preps.reduce((s, p) => s + Object.values(p.eaters).reduce((a, b) => a + b, 0), 0);
  return {
    festivals: preps.map((p) => ({ id: p.festival.id, title: p.festival.title, startsAt: p.festival.startsAt })),
    groups: groupBySupplier(plan),
    rows: plan,
    perFestival,
    eaters,
    missingRecipes: [...new Set(preps.flatMap((p) => p.missingRecipes))],
    totals: {
      costPence: plan.reduce((s, r) => s + r.costPence, 0),
      itemsToBuy: plan.filter((r) => r.buyQty > 0).length,
      itemsCovered: plan.filter((r) => r.buyQty === 0).length,
    },
  };
}
