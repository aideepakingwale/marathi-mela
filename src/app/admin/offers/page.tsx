import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPence } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { OfferForm } from "./offer-form";
import { toggleOfferAction } from "../marketing-actions";

export const metadata = { title: "Offers" };
export const dynamic = "force-dynamic";

function describe(o: { kind: string; value: number }) {
  return o.kind === "PERCENT" ? `${o.value}% off` : o.kind === "FIXED" ? `${formatPence(o.value)} off` : `${formatPence(o.value)} off per seat`;
}

export default async function OffersPage() {
  await requireAdmin();
  const [offers, festivals] = await Promise.all([
    db.offer.findMany({
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
      include: { festival: { select: { title: true } }, bookings: { where: { status: "CONFIRMED" }, select: { discountPence: true } } },
    }),
    db.festival.findMany({ where: { status: { in: ["DRAFT", "PUBLISHED"] } }, select: { id: true, title: true }, orderBy: { startsAt: "asc" } }),
  ]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl">Offer designer</h1>
        <p className="text-muted">Create promo codes and automatic offers: early bird, groups, first bookings, festival specials.</p>
      </div>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Offer</th><th>Code</th><th>Discount</th><th>Rules</th><th>Used</th><th>Discount given</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {offers.map((o) => {
              const rules = [
                o.festival ? o.festival.title : "Any festival",
                o.minSubtotalPence > 0 ? `min purchase ${formatPence(o.minSubtotalPence)}` : null,
                o.minSeats > 1 ? `${o.minSeats}+ seats` : null,
                o.bookBeforeDays ? `${o.bookBeforeDays}+ days ahead` : null,
                o.newCustomersOnly ? "first booking" : null,
                o.validUntil ? `until ${formatDate(o.validUntil)}` : null,
              ].filter(Boolean).join(" · ");
              return (
                <tr key={o.id} className={o.active ? "" : "opacity-60"}>
                  <td className="font-semibold">{o.name}</td>
                  <td className="font-mono">{o.code ?? <span className="text-muted font-sans">automatic</span>}</td>
                  <td>{describe(o)}</td>
                  <td className="text-sm">{rules}</td>
                  <td>{o.bookings.length}{o.maxUses ? ` / ${o.maxUses}` : ""}</td>
                  <td>{formatPence(o.bookings.reduce((s, b) => s + b.discountPence, 0))}</td>
                  <td>
                    <form action={toggleOfferAction}><input type="hidden" name="id" value={o.id} />
                      <button className={`badge ${o.active ? "bg-leaf-light text-leaf" : "bg-sand text-muted"}`} title="Click to pause or resume">{o.active ? "Active" : "Paused"}</button>
                    </form>
                  </td>
                  <td><Link className="underline" href={`/admin/offers/${o.id}`}>Edit</Link></td>
                </tr>
              );
            })}
            {!offers.length && <tr><td colSpan={8} className="text-muted">No offers yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <section>
        <h2 className="text-2xl mb-3">Design a new offer</h2>
        <OfferForm festivals={festivals} />
      </section>
    </div>
  );
}
