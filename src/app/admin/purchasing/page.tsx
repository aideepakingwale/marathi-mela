import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { loadPurchasePlan } from "@/lib/stock";
import { formatPence } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { UNIT_SHORT, formatQty } from "@/lib/purchasing";
import { ActionForm } from "@/components/action-form";
import { Checkbox, SubmitButton } from "@/components/form";
import { PrintButton } from "../festivals/[id]/prep/print-button";
import { recordPurchaseAction, useForFestivalsAction } from "../stock-actions";

export const metadata = { title: "Purchasing" };
export const dynamic = "force-dynamic";

export default async function PurchasingPage({ searchParams }: { searchParams: Promise<{ f?: string | string[]; basis?: string; buffer?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const upcoming = await db.festival.findMany({
    where: { endsAt: { gt: new Date(Date.now() - 14 * 86_400_000) }, status: { in: ["PUBLISHED", "DRAFT", "COMPLETED"] } },
    orderBy: { startsAt: "asc" }, select: { id: true, title: true, startsAt: true, status: true },
  });
  const requested = [sp.f ?? []].flat().filter((id) => upcoming.some((u) => u.id === id));
  // First visit: plan for the next published festival
  const selected = requested.length ? requested : upcoming.filter((u) => u.status === "PUBLISHED" && u.startsAt > new Date()).slice(0, 1).map((u) => u.id);
  const basis = sp.basis === "capacity" ? "capacity" : "booked";
  const buffer = Math.max(0, Math.min(50, Number(sp.buffer ?? 10) || 0));
  const plan = selected.length ? await loadPurchasePlan(selected, basis, buffer) : null;
  const qs = new URLSearchParams([...selected.map((id) => ["f", id]), ["basis", basis], ["buffer", String(buffer)]]);
  const hidden = (
    <>
      {selected.map((id) => <input key={id} type="hidden" name="f" value={id} />)}
      <input type="hidden" name="basis" value={basis} />
      <input type="hidden" name="buffer" value={buffer} />
    </>
  );

  return (
    <div className="space-y-8 prep-sheet">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Purchase <em>planning</em></h1>
          <p className="text-muted">Raw materials needed for your festivals, worked out from bookings and each dish’s recipe, minus what’s already in stock.</p>
        </div>
        {plan && (
          <div className="flex flex-wrap gap-2 no-print">
            <a href={`/admin/purchasing/export?${qs}`} className="btn btn-secondary btn-sm">Download purchase list (CSV)</a>
            <PrintButton />
            <Link href="/admin/stock" className="btn btn-ghost btn-sm">Stock</Link>
          </div>
        )}
      </div>

      <form method="get" className="card card-kath p-5 pt-7 space-y-4 no-print">
        <fieldset>
          <legend className="field-label">Festivals to buy for</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {upcoming.map((u) => (
              <label key={u.id} className="flex items-center gap-2">
                <input type="checkbox" name="f" value={u.id} defaultChecked={selected.includes(u.id)} className="h-4 w-4 accent-saffron" />
                {u.title} <span className="text-sm text-muted">· {formatDate(u.startsAt)}{u.status !== "PUBLISHED" ? ` · ${u.status.toLowerCase()}` : ""}</span>
              </label>
            ))}
            {!upcoming.length && <p className="text-muted">No upcoming festivals.</p>}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-4">
          <fieldset className="flex gap-4 items-center">
            <legend className="field-label">Based on</legend>
            <label className="flex items-center gap-2"><input type="radio" name="basis" value="booked" defaultChecked={basis === "booked"} /> Bookings so far</label>
            <label className="flex items-center gap-2"><input type="radio" name="basis" value="capacity" defaultChecked={basis === "capacity"} /> If every seat sells</label>
          </fieldset>
          <label className="block"><span className="block text-sm font-semibold mb-1">Waste buffer %</span><input name="buffer" type="number" min={0} max={50} defaultValue={buffer} className="input w-24" /></label>
          <button className="btn btn-primary">Calculate</button>
        </div>
      </form>

      {!plan ? (
        <p className="notice">Choose at least one festival.</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            For {plan.festivals.map((f) => `${f.title} (${formatDate(f.startsAt)})`).join(", ")}. {basis === "booked" ? "Based on confirmed bookings and seats held at checkout." : "As if every seat sells."} Includes a {buffer}% buffer and the refill factor set on each festival.
          </p>
          {plan.missingRecipes.length > 0 && <p className="notice notice-error">No recipe yet for: {plan.missingRecipes.join(", ")}. Add their ingredients in Menu items, or they won’t be on this list.</p>}

          <dl className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <div className="card card-kath p-4 pt-6"><dt className="text-sm text-muted">Guests to feed</dt><dd className="text-2xl font-bold">{Math.round(plan.eaters)}</dd></div>
            <div className="card card-kath p-4 pt-6"><dt className="text-sm text-muted">Items to buy</dt><dd className="text-2xl font-bold">{plan.totals.itemsToBuy}</dd></div>
            <div className="card card-kath p-4 pt-6"><dt className="text-sm text-muted">Covered by stock</dt><dd className="text-2xl font-bold text-leaf">{plan.totals.itemsCovered}</dd></div>
            <div className="card card-kath card-kath-rani p-4 pt-6"><dt className="text-sm text-muted">Estimated cost</dt><dd className="text-2xl font-bold">{formatPence(plan.totals.costPence)}</dd></div>
          </dl>

          {plan.rows.length === 0 ? (
            <p className="notice">Nothing to cook yet: no bookings. Try “If every seat sells” to plan ahead.</p>
          ) : plan.groups.map((g) => (
            <section key={g.supplier} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl">{g.supplier}</h2>
                <p className="font-semibold">Subtotal {formatPence(g.costPence)}</p>
              </div>
              <div className="overflow-x-auto card">
                <table className="table">
                  <thead><tr><th>Ingredient</th><th>Needed</th><th>In stock</th><th>To buy</th><th>Buy</th><th>Price</th><th>Est. cost</th><th className="no-print">Used in</th></tr></thead>
                  <tbody>
                    {g.rows.map((r) => (
                      <tr key={r.ingredientId} className={r.buyQty === 0 ? "opacity-60" : ""}>
                        <td className="font-semibold"><Link href={`/admin/ingredients/${r.ingredientId}`} className="underline underline-offset-4">{r.name}</Link></td>
                        <td className="whitespace-nowrap">{formatQty(r.needed, r.unit)}</td>
                        <td className="whitespace-nowrap">{formatQty(r.onHand, r.unit)}</td>
                        <td className="whitespace-nowrap">{r.toBuy > 0 ? formatQty(r.toBuy, r.unit) : <span className="text-leaf">In stock</span>}</td>
                        <td className="whitespace-nowrap font-bold">{r.buyQty > 0 ? (r.packs ? `${r.packs} × ${r.packLabel || formatQty(r.packSize!, r.unit)}` : formatQty(r.buyQty, r.unit)) : "–"}</td>
                        <td className="whitespace-nowrap">{formatPence(r.pricePence)}/{UNIT_SHORT[r.unit]}</td>
                        <td className="whitespace-nowrap">{r.costPence ? formatPence(r.costPence) : "–"}</td>
                        <td className="text-xs text-muted no-print max-w-xs">{r.usedIn.join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          {plan.rows.length > 0 && (
            <section className="grid gap-4 lg:grid-cols-2 no-print" aria-label="Update stock">
              <ActionForm action={recordPurchaseAction} className="card card-kath p-5 pt-7 space-y-3">
                {hidden}
                <h2 className="text-xl">After shopping</h2>
                <p className="text-sm text-muted">Adds everything in the “Buy” column to stock, with its estimated cost. If you bought different amounts, record them one by one in Stock instead.</p>
                <Checkbox name="confirm" label={`I bought these ${plan.totals.itemsToBuy} items`} />
                <SubmitButton className="btn btn-primary btn-sm">Record this purchase</SubmitButton>
              </ActionForm>
              <ActionForm action={useForFestivalsAction} className="card card-kath card-kath-rani p-5 pt-7 space-y-3">
                {hidden}
                <h2 className="text-xl">After the festival</h2>
                <p className="text-sm text-muted">Takes the “Needed” amounts off stock, once per festival. Do a stock-take afterwards to catch any difference.</p>
                <Checkbox name="confirm" label="The cooking for these festivals is done" />
                <SubmitButton className="btn btn-secondary btn-sm">Use stock for these festivals</SubmitButton>
              </ActionForm>
            </section>
          )}
        </>
      )}
    </div>
  );
}
