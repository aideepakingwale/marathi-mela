import { currentUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { loadPurchasePlan } from "@/lib/stock";
import { UNIT_SHORT, roundQty } from "@/lib/purchasing";

export const dynamic = "force-dynamic";

/** The purchase list as CSV, one section per supplier, ready to send or take shopping. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const ids = [...new Set(sp.getAll("f"))].slice(0, 12);
  if (!ids.length) return new Response("Choose at least one festival", { status: 400 });
  const basis = sp.get("basis") === "capacity" ? "capacity" : "booked";
  const buffer = Math.max(0, Math.min(50, Number(sp.get("buffer") ?? 10) || 0));
  const plan = await loadPurchasePlan(ids, basis, buffer);

  const rows: unknown[][] = [
    ["Purchase list", plan.festivals.map((f) => f.title).join(" + "), basis === "capacity" ? "If every seat sells" : "Bookings so far", `Buffer ${buffer}%`],
    [],
    ["Supplier", "Ingredient", "Unit", "Needed", "In stock", "To buy", "Pack", "Packs", "Quantity to buy", "Price per unit (GBP)", "Estimated cost (GBP)", "Used in"],
  ];
  for (const g of plan.groups) {
    for (const r of g.rows) {
      rows.push([
        g.supplier, r.name, UNIT_SHORT[r.unit] ?? r.unit, roundQty(r.needed, r.unit), roundQty(r.onHand, r.unit), roundQty(r.toBuy, r.unit),
        r.packSize ? (r.packLabel || `${r.packSize} ${UNIT_SHORT[r.unit]}`) : "", r.packs ?? "", roundQty(r.buyQty, r.unit),
        (r.pricePence / 100).toFixed(2), (r.costPence / 100).toFixed(2), r.usedIn.join("; "),
      ]);
    }
    rows.push(["", `Subtotal ${g.supplier}`, "", "", "", "", "", "", "", "", (g.costPence / 100).toFixed(2), ""]);
  }
  rows.push([], ["", "Total", "", "", "", "", "", "", "", "", (plan.totals.costPence / 100).toFixed(2), ""]);
  const slug = plan.festivals.length === 1 ? plan.festivals[0].title.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "festivals";
  return csvResponse(`purchase-list-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}
