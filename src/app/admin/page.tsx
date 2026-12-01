import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { expireStaleHolds } from "@/lib/bookings";
import { getPaymentConfig } from "@/lib/payments";
import { seatsTaken } from "@/lib/pricing";
import { formatPence } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/time";
import { ADMIN_NAV } from "./admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  await requireAdmin();
  await expireStaleHolds();
  const now = new Date();
  const stockRows = await db.ingredient.findMany({ where: { active: true }, select: { stockOnHand: true, reorderLevel: true } });
  const stockAlerts = stockRows.filter((i) => i.reorderLevel !== null && i.stockOnHand <= i.reorderLevel).length;
  const [festivals, confirmed, recent, cfg] = await Promise.all([
    db.festival.findMany({
      where: { endsAt: { gt: now }, status: { in: ["DRAFT", "PUBLISHED"] } },
      orderBy: { startsAt: "asc" },
      include: { sittings: { include: { bookings: { select: { seats: true, status: true, holdExpiresAt: true } } } } },
    }),
    db.booking.aggregate({ where: { status: "CONFIRMED" }, _sum: { totalPence: true, seats: true }, _count: true }),
    db.booking.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { user: { select: { name: true } }, festival: { select: { title: true } } } }),
    getPaymentConfig(),
  ]);

  const stats = [
    ["Upcoming festivals", String(festivals.length)],
    ["Confirmed bookings", String(confirmed._count)],
    ["Seats sold", String(confirmed._sum.seats ?? 0)],
    ["Revenue taken", formatPence(confirmed._sum.totalPence ?? 0)],
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Dashboard</h1>
        <Link href="/admin/festivals/new" className="btn btn-primary">Host a new festival</Link>
      </div>

      {cfg.provider === "SIMULATED" && (
        <p className="notice">Payments are in <strong>test mode</strong>: no money is taken. <Link href="/admin/payments" className="underline font-semibold">Connect Stripe</Link> before selling real tickets.</p>
      )}

      {stockAlerts > 0 && (
        <p className="notice">📦 <strong>{stockAlerts} ingredient{stockAlerts === 1 ? " is" : "s are"} at or below the reorder level.</strong> <Link href="/admin/stock?status=attention" className="underline font-semibold">Check stock</Link> or <Link href="/admin/purchasing" className="underline font-semibold">plan purchases</Link>.</p>
      )}

      <dl className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="text-2xl font-bold">{v}</dd></div>
        ))}
      </dl>

      <section>
        <h2 className="text-2xl">Upcoming festivals</h2>
        <div className="mt-3 overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Festival</th><th>Date</th><th>Status</th><th>Seats sold</th><th></th></tr></thead>
            <tbody>
              {festivals.map((f) => {
                const cap = f.sittings.reduce((s, x) => s + x.capacity, 0);
                const sold = f.sittings.reduce((s, x) => s + seatsTaken(x.bookings), 0);
                const pct = cap ? Math.round((sold / cap) * 100) : 0;
                return (
                  <tr key={f.id}>
                    <td className="font-semibold">{f.title}</td>
                    <td>{formatDate(f.startsAt)}</td>
                    <td>{f.status.toLowerCase()}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded bg-sand overflow-hidden" aria-hidden><div className="h-full bg-saffron" style={{ width: `${pct}%` }} /></div>
                        {sold}/{cap}
                      </div>
                    </td>
                    <td><Link className="underline" href={`/admin/festivals/${f.id}`}>Manage</Link></td>
                  </tr>
                );
              })}
              {!festivals.length && <tr><td colSpan={5} className="text-muted">No upcoming festivals. <Link href="/admin/festivals/new" className="underline">Host one</Link>.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-2xl">Latest bookings</h2>
        <div className="mt-3 overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Reference</th><th>Customer</th><th>Festival</th><th>Seats</th><th>Total</th><th>Status</th><th>Made</th></tr></thead>
            <tbody>
              {recent.map((b) => (
                <tr key={b.id}>
                  <td><Link className="underline font-mono" href={`/bookings/${b.reference}`}>{b.reference}</Link></td>
                  <td>{b.user.name}</td><td>{b.festival.title}</td><td>{b.seats}</td><td>{formatPence(b.totalPence)}</td>
                  <td>{b.status.replace("_", " ").toLowerCase()}</td><td>{formatDateTime(b.createdAt)}</td>
                </tr>
              ))}
              {!recent.length && <tr><td colSpan={7} className="text-muted">No bookings yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="map-h">
        <h2 id="map-h" className="text-2xl">Manage your <em>site</em></h2>
        <p className="text-muted text-sm">Everything you can change, grouped by job.</p>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {ADMIN_NAV.map((g) => (
            <div key={g.group} className="card card-kath p-5 pt-7">
              <h3 className="text-lg font-display text-rani">{g.group}</h3>
              <ul className="mt-2 space-y-3">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link href={i.href} className="font-semibold text-maroon underline underline-offset-4"><span aria-hidden className="mr-1.5">{i.icon}</span>{i.label}</Link>
                    <p className="text-sm text-muted">{i.about}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
