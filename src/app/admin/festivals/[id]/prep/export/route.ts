import { currentUser } from "@/lib/auth";
import { loadPrep } from "@/lib/prep-data";
import { csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const url = new URL(req.url);
  const basis = url.searchParams.get("basis") === "capacity" ? "capacity" : "booked";
  const buffer = Math.max(0, Math.min(50, Number(url.searchParams.get("buffer") ?? 10) || 0));
  const prep = await loadPrep(id, basis, buffer);
  if (!prep) return new Response("Not found", { status: 404 });

  const rows: unknown[][] = [
    [prep.festival.title, basis === "capacity" ? "If sold out" : "Based on bookings", `Buffer ${buffer}%`, `Refill x${prep.festival.refillFactor}`],
    [],
    ["PORTIONS"], ["Dish", "Section", "Eaters", "Per guest", "Included", "Portions", "Interest"],
    ...prep.planned.map((d) => [d.name, d.section, d.guests.toFixed(1), d.portionsPerGuest, d.included ? "yes" : "no", d.portions, d.interest]),
    [],
    ["SHOPPING LIST"], ["Ingredient", "Amount", "Unit", "Estimated cost (GBP)"],
    ...prep.shopping.map((r) => [r.name, r.amount, r.unit === "EACH" ? "pcs" : r.unit === "LITRE" ? "L" : "kg", (r.costPence / 100).toFixed(2)]),
    ["Total", "", "", (prep.ingredientCost / 100).toFixed(2)],
  ];
  return csvResponse(`prep-${prep.festival.slug}-${basis}.csv`, rows);
}
