import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { UNIT_SHORT, roundQty, stockStatus } from "@/lib/purchasing";

export const dynamic = "force-dynamic";

/** Stock-take sheet: current stock with an empty "Counted" column to fill in on the shelf. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const status = sp.get("status") ?? "";
  const supplier = sp.get("supplier") ?? "";
  const rows = (await db.ingredient.findMany({ where: { active: true }, orderBy: [{ supplier: "asc" }, { name: "asc" }] }))
    .map((i) => ({ ...i, status: stockStatus(i.stockOnHand, i.reorderLevel) }))
    .filter((i) => (!q || i.name.toLowerCase().includes(q))
      && (!status || (status === "attention" ? i.status !== "OK" : i.status === status))
      && (!supplier || (supplier === "none" ? !i.supplier : i.supplier === supplier)));
  return csvResponse(`stock-${new Date().toISOString().slice(0, 10)}.csv`, [
    ["Ingredient", "Supplier", "Unit", "In stock", "Reorder level", "Status", "Price per unit (GBP)", "Stock value (GBP)", "Counted"],
    ...rows.map((i) => [
      i.name, i.supplier ?? "", UNIT_SHORT[i.unit] ?? i.unit, roundQty(i.stockOnHand, i.unit), i.reorderLevel ?? "", i.status,
      (i.pricePence / 100).toFixed(2), ((i.stockOnHand * i.pricePence) / 100).toFixed(2), "",
    ]),
  ]);
}
