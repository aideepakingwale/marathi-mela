"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { loadPurchasePlan, recordMovement } from "@/lib/stock";
import { formatQty } from "@/lib/purchasing";
import { fieldErrors, stockMoveSchema, type FormState } from "@/lib/validation";

const refresh = () => {
  revalidatePath("/admin/stock");
  revalidatePath("/admin/purchasing");
  revalidatePath("/admin");
};

/** Read the festivals, basis and buffer a purchase plan was made for. */
function planInputs(form: FormData) {
  const festivalIds = [...new Set(form.getAll("f").map(String).filter(Boolean))].slice(0, 12);
  const basis = form.get("basis") === "capacity" ? "capacity" as const : "booked" as const;
  const buffer = Math.max(0, Math.min(50, Number(form.get("buffer") ?? 10) || 0));
  return { festivalIds, basis, buffer };
}

/** One stock movement: goods in, used, wasted, or a stock-take count. */
export async function stockMoveAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = stockMoveSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const ing = await db.ingredient.findUnique({ where: { id: d.ingredientId }, select: { name: true, unit: true } });
  if (!ing) return { message: "Ingredient not found." };
  const r = await db.$transaction((tx) => recordMovement(tx, {
    ingredientId: d.ingredientId, kind: d.kind, qty: d.qty, note: d.note ?? null, actorId: admin.id,
    costPence: d.kind === "RECEIVE" ? d.cost ?? null : null,
  }));
  await audit(admin.id, `stock.${d.kind.toLowerCase()}`, "Stock", d.ingredientId, { qty: d.qty, change: r.change, balance: r.balance });
  refresh();
  const what = { RECEIVE: "Received", USE: "Used", WASTE: "Wasted", COUNT: "Counted" }[d.kind];
  return {
    ok: true,
    message: `${what}: ${ing.name} is now ${formatQty(r.balance, ing.unit)}${r.clamped ? " (more than was in stock, so it’s now 0)" : ""}.`,
  };
}

/** After shopping: add everything on the purchase list to stock. */
export async function recordPurchaseAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (form.get("confirm") !== "on") return { message: "Tick the box to confirm you bought these items." };
  const { festivalIds, basis, buffer } = planInputs(form);
  if (!festivalIds.length) return { message: "Choose at least one festival." };
  const plan = await loadPurchasePlan(festivalIds, basis, buffer);
  const toBuy = plan.rows.filter((r) => r.buyQty > 0);
  if (!toBuy.length) return { message: "Nothing to buy: stock already covers this plan." };
  const note = `Purchase for ${plan.festivals.map((f) => f.title).join(", ")}`;
  await db.$transaction(async (tx) => {
    for (const r of toBuy) await recordMovement(tx, { ingredientId: r.ingredientId, kind: "RECEIVE", qty: r.buyQty, costPence: r.costPence, note, actorId: admin.id });
  }, { timeout: 30_000 });
  await audit(admin.id, "stock.purchase_recorded", "Stock", null, { festivals: festivalIds, items: toBuy.length, costPence: plan.totals.costPence });
  refresh();
  return { ok: true, message: `Added ${toBuy.length} items to stock.` };
}

/** After the festival: take what was cooked off stock, once per festival. */
export async function useForFestivalsAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (form.get("confirm") !== "on") return { message: "Tick the box to confirm the cooking is done." };
  const { festivalIds, basis, buffer } = planInputs(form);
  if (!festivalIds.length) return { message: "Choose at least one festival." };
  const already = await db.stockMovement.findMany({ where: { kind: "USE", festivalId: { in: festivalIds } }, distinct: ["festivalId"], select: { festivalId: true } });
  if (already.length) {
    const titles = await db.festival.findMany({ where: { id: { in: already.map((a) => a.festivalId!) } }, select: { title: true } });
    return { message: `Usage is already recorded for ${titles.map((t) => t.title).join(", ")}. Untick it to avoid counting it twice, or use a stock-take to correct stock.` };
  }
  const plan = await loadPurchasePlan(festivalIds, basis, buffer);
  let lines = 0, short = 0;
  await db.$transaction(async (tx) => {
    for (const f of plan.perFestival) {
      for (const [ingredientId, qty] of f.amounts) {
        if (qty <= 0) continue;
        const r = await recordMovement(tx, { ingredientId, kind: "USE", qty, festivalId: f.festivalId, note: `Used for ${f.title}`, actorId: admin.id });
        lines++;
        if (r.clamped) short++;
      }
    }
  }, { timeout: 30_000 });
  await audit(admin.id, "stock.usage_recorded", "Stock", null, { festivals: festivalIds, lines, short, basis, buffer });
  refresh();
  return { ok: true, message: `Took ${lines} ingredient amounts off stock.${short ? ` ${short} were more than was in stock and are now at 0: do a stock-take to correct them.` : ""}` };
}
