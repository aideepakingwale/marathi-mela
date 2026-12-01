import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { loadPrep, type PrepBasis } from "@/lib/prep-data";
import { formatPence } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { FESTIVAL_SECTIONS, label } from "@/lib/constants";
import { PrintButton } from "./print-button";

export const metadata = { title: "Kitchen prep sheet" };
export const dynamic = "force-dynamic";

export default async function PrepPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ basis?: string; buffer?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const basis: PrepBasis = sp.basis === "capacity" ? "capacity" : "booked";
  const buffer = Math.max(0, Math.min(50, Number(sp.buffer ?? 10) || 0));
  const prep = await loadPrep(id, basis, buffer);
  if (!prep) notFound();
  const { festival } = prep;
  const q = (b: PrepBasis) => `?basis=${b}&buffer=${buffer}`;

  return (
    <div className="space-y-8 max-w-5xl prep-sheet">
      <div className="no-print">
        <Link href={`/admin/festivals/${festival.id}`} className="text-sm underline text-muted">← {festival.title}</Link>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Kitchen prep sheet</h1>
          <p className="text-muted">{festival.title} · {formatDate(festival.startsAt)} · {festival.venue.name}</p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <Link href={q("booked")} className={`btn btn-sm ${basis === "booked" ? "btn-primary" : "btn-ghost"}`}>Based on bookings</Link>
          <Link href={q("capacity")} className={`btn btn-sm ${basis === "capacity" ? "btn-primary" : "btn-ghost"}`}>If sold out</Link>
          <a href={`/admin/festivals/${festival.id}/prep/export${q(basis)}`} className="btn btn-sm btn-secondary">Download CSV</a>
          <Link href={`/admin/purchasing?f=${festival.id}&basis=${basis}&buffer=${buffer}`} className="btn btn-sm btn-primary">Purchase list with stock</Link>
          <PrintButton />
        </div>
      </div>

      <form className="no-print flex flex-wrap items-end gap-3 card p-4" method="get">
        <input type="hidden" name="basis" value={basis} />
        <label className="block">
          <span className="block text-sm font-semibold mb-1">Shopping buffer for waste (%)</span>
          <input name="buffer" type="number" min={0} max={50} defaultValue={buffer} className="input w-28" />
        </label>
        <button className="btn btn-ghost btn-sm">Recalculate</button>
        <p className="text-sm text-muted">Refill factor for included dishes: ×{festival.refillFactor} (change it on the festival page).</p>
      </form>

      {prep.missingRecipes.length > 0 && (
        <p className="notice notice-error">No recipe yet for: {prep.missingRecipes.join(", ")}. Add ingredients in Menu items so they appear on the shopping list.</p>
      )}

      <section>
        <h2 className="text-2xl mb-3">Head count</h2>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Ticket</th><th>Offering</th><th>Count</th><th>Portion factor</th><th>Eaters</th></tr></thead>
            <tbody>
              {prep.tickets.map((t) => (
                <tr key={t.id}><td>{t.name}</td><td>{t.offering ? label(FESTIVAL_SECTIONS, t.offering) : "Main thali"}</td><td>{t.count}</td><td>×{t.portionFactor}</td><td>{(t.count * t.portionFactor).toFixed(1)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-2xl mb-3">Portions to cook</h2>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Dish</th><th>Section</th><th>Eaters</th><th>Per guest</th><th>Refill</th><th>Portions</th><th>Interest ♥</th></tr></thead>
            <tbody>
              {prep.planned.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold">{d.name} {d.nameMr && <span lang="mr" className="text-muted font-normal">{d.nameMr}</span>}</td>
                  <td>{label(FESTIVAL_SECTIONS, d.section)}</td>
                  <td>{d.guests.toFixed(1)}</td>
                  <td>{d.portionsPerGuest}</td>
                  <td>{d.included ? `×${festival.refillFactor}` : "–"}</td>
                  <td className="font-bold">{d.portions}</td>
                  <td>{d.interest || "–"}</td>
                </tr>
              ))}
              {!prep.planned.length && <tr><td colSpan={7} className="text-muted">No dishes on this menu yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted mt-2">Interest counts are guests who hearted a dish. Use them to adjust portions of popular dishes.</p>
      </section>

      <section>
        <h2 className="text-2xl mb-3">Shopping list (+{buffer}% buffer)</h2>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Ingredient</th><th>Buy</th><th>Estimated cost</th></tr></thead>
            <tbody>
              {prep.shopping.map((r) => (<tr key={r.ingredientId}><td>{r.name}</td><td className="font-semibold">{r.display}</td><td>{formatPence(r.costPence)}</td></tr>))}
              {!prep.shopping.length && <tr><td colSpan={3} className="text-muted">Nothing to buy yet.</td></tr>}
            </tbody>
            {prep.shopping.length > 0 && (
              <tfoot><tr><th colSpan={2}>Total ingredient cost</th><th>{formatPence(prep.ingredientCost)}</th></tr></tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
