import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPence } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { UNIT_SHORT, formatQty, stockStatus, type StockStatus } from "@/lib/purchasing";
import { ActionForm } from "@/components/action-form";
import { Field, SubmitButton } from "@/components/form";
import { stockMoveAction } from "../stock-actions";

export const metadata = { title: "Stock" };
export const dynamic = "force-dynamic";

const STATUS: Record<StockStatus, { label: string; cls: string }> = {
  OUT: { label: "Out of stock", cls: "bg-[#f9e1e4] text-[#a3122a]" },
  LOW: { label: "Low", cls: "bg-turmeric-light text-maroon" },
  OK: { label: "OK", cls: "bg-leaf-light text-leaf" },
};
const KIND_LABEL: Record<string, string> = { RECEIVE: "Received", USE: "Used", WASTE: "Wasted", COUNT: "Stock-take", ADJUST: "Adjusted" };

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; supplier?: string; ingredient?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 80) ?? "";
  const [all, moves] = await Promise.all([
    db.ingredient.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.stockMovement.findMany({
      where: sp.ingredient ? { ingredientId: sp.ingredient } : undefined,
      orderBy: { createdAt: "desc" }, take: sp.ingredient ? 200 : 40,
      include: { ingredient: { select: { name: true, unit: true } } },
    }),
  ]);
  const actors = await db.user.findMany({ where: { id: { in: [...new Set(moves.map((m) => m.actorId).filter((x): x is string => !!x))] } }, select: { id: true, name: true } });
  const who = new Map(actors.map((a) => [a.id, a.name]));
  const festivals = await db.festival.findMany({ where: { id: { in: [...new Set(moves.map((m) => m.festivalId).filter((x): x is string => !!x))] } }, select: { id: true, title: true } });
  const fest = new Map(festivals.map((f) => [f.id, f.title]));

  const rows = all.map((i) => ({ ...i, status: stockStatus(i.stockOnHand, i.reorderLevel), valuePence: Math.round(i.stockOnHand * i.pricePence) }));
  const suppliers = [...new Set(all.map((i) => i.supplier).filter((s): s is string => !!s))].sort();
  const shown = rows.filter((r) =>
    (!q || r.name.toLowerCase().includes(q.toLowerCase())) &&
    (!sp.status || (sp.status === "attention" ? r.status !== "OK" : r.status === sp.status)) &&
    (!sp.supplier || (sp.supplier === "none" ? !r.supplier : r.supplier === sp.supplier)),
  );
  const totalValue = rows.reduce((s, r) => s + r.valuePence, 0);
  const low = rows.filter((r) => r.status === "LOW").length;
  const out = rows.filter((r) => r.status === "OUT").length;
  const focus = sp.ingredient ? all.find((i) => i.id === sp.ingredient) : null;
  const exportQs = new URLSearchParams(Object.entries({ q, status: sp.status ?? "", supplier: sp.supplier ?? "" }).filter(([, v]) => v));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Stock <em>inventory</em></h1>
          <p className="text-muted">Raw materials in the kitchen store. Record goods received, used and wasted, and do a stock-take to correct counts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/purchasing" className="btn btn-primary btn-sm">Plan purchases</Link>
          <a href={`/admin/stock/export?${exportQs}`} className="btn btn-secondary btn-sm">Download stock-take sheet (CSV)</a>
        </div>
      </div>

      <dl className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="card card-kath p-4 pt-6"><dt className="text-sm text-muted">Ingredients tracked</dt><dd className="text-2xl font-bold">{rows.length}</dd></div>
        <div className="card card-kath p-4 pt-6"><dt className="text-sm text-muted">Stock value</dt><dd className="text-2xl font-bold">{formatPence(totalValue)}</dd></div>
        <div className="card card-kath card-kath-rani p-4 pt-6"><dt className="text-sm text-muted">Low</dt><dd className="text-2xl font-bold text-maroon">{low}</dd></div>
        <div className="card card-kath card-kath-rani p-4 pt-6"><dt className="text-sm text-muted">Out of stock</dt><dd className="text-2xl font-bold text-[#a3122a]">{out}</dd></div>
      </dl>

      <form method="get" className="card p-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] items-end">
        <label className="block"><span className="block text-sm font-semibold mb-1">Search</span><input name="q" defaultValue={q} placeholder="Ingredient name" className="input" /></label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Status</span>
          <select name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">All</option><option value="attention">Low or out</option><option value="LOW">Low</option><option value="OUT">Out of stock</option><option value="OK">OK</option>
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Supplier</span>
          <select name="supplier" defaultValue={sp.supplier ?? ""} className="input">
            <option value="">All</option>{suppliers.map((s) => <option key={s} value={s}>{s}</option>)}<option value="none">No supplier set</option>
          </select>
        </label>
        <button className="btn btn-primary">Filter</button>
      </form>

      <div className="space-y-2">
        {shown.map((r) => (
          <div key={r.id} className="card p-3 sm:p-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] items-center">
            <div>
              <Link href={`/admin/stock?ingredient=${r.id}#history`} className="font-semibold text-maroon underline underline-offset-4">{r.name}</Link>
              <p className="text-xs text-muted">{r.supplier ?? "No supplier set"}{r.packSize ? ` · ${r.packLabel || `packs of ${formatQty(r.packSize, r.unit)}`}` : ""} · {formatPence(r.pricePence)}/{UNIT_SHORT[r.unit]}</p>
            </div>
            <div><p className="text-xs text-muted">In stock</p><p className="font-bold">{formatQty(r.stockOnHand, r.unit)}</p></div>
            <div><p className="text-xs text-muted">Reorder at</p><p>{r.reorderLevel !== null ? formatQty(r.reorderLevel, r.unit) : "–"}</p></div>
            <div><span className={`badge ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span><p className="text-xs text-muted mt-1">{formatPence(r.valuePence)}</p></div>
            <details className="sm:justify-self-end">
              <summary className="cursor-pointer btn btn-ghost btn-sm">Update…</summary>
              <ActionForm action={stockMoveAction} resetOnSuccess labels={{ qty: "Quantity", cost: "Cost" }} className="mt-2 w-72 space-y-2 p-3 rounded-lg bg-cream">
                <input type="hidden" name="ingredientId" value={r.id} />
                <label className="block"><span className="block text-sm font-semibold mb-1">What happened</span>
                  <select name="kind" className="input" defaultValue="RECEIVE">
                    <option value="RECEIVE">Goods received (add)</option>
                    <option value="USE">Used in cooking (take off)</option>
                    <option value="WASTE">Wasted or spoilt (take off)</option>
                    <option value="COUNT">Stock-take: set to what I counted</option>
                  </select>
                </label>
                <Field name="qty" label={`Quantity (${UNIT_SHORT[r.unit]})`} type="number" step="0.001" min="0" />
                <Field name="cost" label="Cost £ (optional, goods received)" type="number" step="0.01" min="0" />
                <Field name="note" label="Note (optional)" placeholder="e.g. Wing Yip invoice 4521" />
                <SubmitButton className="btn btn-primary btn-sm">Save</SubmitButton>
              </ActionForm>
            </details>
          </div>
        ))}
        {!shown.length && <p className="notice">No ingredients match.</p>}
      </div>

      <section id="history" className="scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl">{focus ? <>History: {focus.name}</> : "Recent stock movements"}</h2>
          {focus && <Link href="/admin/stock#history" className="text-sm underline">Show all ingredients</Link>}
        </div>
        <div className="mt-3 overflow-x-auto card">
          <table className="table">
            <thead><tr><th>When</th><th>Ingredient</th><th>What</th><th>Change</th><th>Stock after</th><th>Cost</th><th>By</th><th>Note</th></tr></thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                  <td>{m.ingredient.name}</td>
                  <td>{KIND_LABEL[m.kind] ?? m.kind}</td>
                  <td className={`font-semibold whitespace-nowrap ${m.change >= 0 ? "text-leaf" : "text-[#a3122a]"}`}>{m.change >= 0 ? "+" : "−"}{formatQty(Math.abs(m.change), m.ingredient.unit)}</td>
                  <td className="whitespace-nowrap">{formatQty(m.balanceAfter, m.ingredient.unit)}</td>
                  <td>{m.costPence !== null ? formatPence(m.costPence) : ""}</td>
                  <td>{m.actorId ? who.get(m.actorId) ?? "Removed user" : "System"}</td>
                  <td className="text-sm text-muted">{[m.festivalId ? fest.get(m.festivalId) : null, m.note].filter(Boolean).join(" · ")}</td>
                </tr>
              ))}
              {!moves.length && <tr><td colSpan={8} className="text-muted">No stock movements yet. Record goods received to start.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
