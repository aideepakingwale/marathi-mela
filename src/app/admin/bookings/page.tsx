import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bookingWhere } from "@/lib/booking-filters";
import { formatPence } from "@/lib/money";
import { formatDateTime, formatTime } from "@/lib/time";
import { BOOKING_STATUSES } from "@/lib/constants";
import { isActiveBooking } from "@/lib/pricing";
import { ActionForm } from "@/components/action-form";
import { Checkbox, SubmitButton } from "@/components/form";
import { adminCancelPendingAction, refundBookingAction, toggleCheckInAction } from "../booking-payment-actions";

export const metadata = { title: "Bookings" };
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  CONFIRMED: "bg-[#e3f1e5] text-leaf", PENDING_PAYMENT: "bg-turmeric-light text-maroon", CANCELLED: "bg-[#eee] text-muted",
  EXPIRED: "bg-[#eee] text-muted", REFUNDED: "bg-[#f9e1e4] text-maroon",
};

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ festival?: string; status?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = bookingWhere(sp);
  const PAGE = 50;
  const [festivals, bookings, total, totals] = await Promise.all([
    db.festival.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } }),
    db.booking.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE,
      include: { user: { select: { name: true, email: true } }, festival: { select: { title: true } }, sitting: true, lines: true, offer: { select: { name: true } } },
    }),
    db.booking.count({ where }),
    db.booking.aggregate({ where: { ...where, status: "CONFIRMED" }, _sum: { totalPence: true, seats: true }, _count: true }),
  ]);
  // An email to the guest whose latest attempt failed (confirmation, refund or reminder) is flagged on the booking.
  const mails = await db.emailLog.findMany({ where: { bookingId: { in: bookings.map((b) => b.id) } }, orderBy: { createdAt: "asc" }, select: { bookingId: true, kind: true, status: true } });
  const lastByKind = new Map(mails.map((m) => [`${m.bookingId}|${m.kind}`, m.status]));
  const mailFailed = new Set([...lastByKind].filter(([, st]) => st === "FAILED").map(([k]) => k.split("|")[0]));
  const qs = new URLSearchParams(Object.entries({ festival: sp.festival ?? "", status: sp.status ?? "", q: sp.q ?? "" }).filter(([, v]) => v));
  const pages = Math.ceil(total / PAGE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Bookings</h1>
        <a href={`/admin/bookings/export?${qs}`} className="btn btn-secondary btn-sm">Download CSV</a>
      </div>

      <form method="get" className="card p-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1.5fr_auto] items-end">
        <label className="block"><span className="block text-sm font-semibold mb-1">Festival</span>
          <select name="festival" defaultValue={sp.festival ?? ""} className="input">
            <option value="">All festivals</option>
            {festivals.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Status</span>
          <select name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">Any status</option>
            {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Search</span>
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Reference, name, email or phone" className="input" />
        </label>
        <button className="btn btn-primary">Filter</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-sm text-muted">Confirmed bookings</p><p className="text-2xl font-bold">{totals._count}</p></div>
        <div className="card p-4"><p className="text-sm text-muted">Confirmed seats</p><p className="text-2xl font-bold">{totals._sum.seats ?? 0}</p></div>
        <div className="card p-4"><p className="text-sm text-muted">Revenue (confirmed)</p><p className="text-2xl font-bold">{formatPence(totals._sum.totalPence ?? 0)}</p></div>
      </div>

      <div className="space-y-3">
        {bookings.map((b) => {
          const held = b.status === "PENDING_PAYMENT" && isActiveBooking(b);
          return (
            <article key={b.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono font-bold">{b.reference} <span className={`badge ${STATUS_STYLE[b.status] ?? ""}`}>{b.status.replace("_", " ").toLowerCase()}{b.status === "PENDING_PAYMENT" && !held ? " (hold expired)" : ""}</span>
                    {b.checkedInAt && <span className="badge bg-[#e3f1e5] text-leaf ml-1">checked in {formatTime(b.checkedInAt)}</span>}
                    {mailFailed.has(b.id) && <Link href={`/admin/emails?q=${encodeURIComponent(b.user.email)}`} className="badge bg-[#fbe3e3] text-[#9b1c1c] ml-1 underline">email failed: resend</Link>}</p>
                  <p className="font-semibold mt-1">{b.user.name} <span className="font-normal text-muted">· {b.user.email}{b.phone ? ` · ${b.phone}` : ""}</span></p>
                  <p className="text-sm text-muted">{b.festival.title} · {b.sitting.label}, {formatDateTime(b.sitting.startsAt)}</p>
                  <p className="text-sm mt-1">{b.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}</p>
                  {b.allergyNotes && <p className="text-sm mt-1 text-maroon"><strong>Allergies / diet:</strong> {b.allergyNotes}</p>}
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold">{formatPence(b.totalPence)}</p>
                  {b.discountPence > 0 && <p className="text-xs text-muted">Offer: −{formatPence(b.discountPence)}{b.offer ? ` (${b.offer.name})` : ""}</p>}
                  {b.pointsRedeemed > 0 && <p className="text-xs text-muted">Points: −{formatPence(b.pointsValuePence)} ({b.pointsRedeemed} pts)</p>}
                  <p className="text-xs text-muted">{b.paymentProvider.toLowerCase()} · booked {formatDateTime(b.createdAt)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 items-start mt-3">
                {b.status === "CONFIRMED" && (
                  <form action={toggleCheckInAction}><input type="hidden" name="id" value={b.id} />
                    <button className="btn btn-sm btn-secondary">{b.checkedInAt ? "Undo check-in" : "Check in"}</button></form>
                )}
                {b.status === "PENDING_PAYMENT" && (
                  <form action={adminCancelPendingAction}><input type="hidden" name="id" value={b.id} /><button className="btn btn-sm btn-ghost">Cancel hold</button></form>
                )}
                {b.status === "CONFIRMED" && (
                  <details className="w-full sm:w-auto">
                    <summary className="cursor-pointer text-sm underline text-[#a3122a]">Refund…</summary>
                    <ActionForm action={refundBookingAction} className="mt-2 space-y-2 p-3 rounded-lg bg-cream">
                      <input type="hidden" name="id" value={b.id} />
                      <Checkbox name="confirm" label={`Refund ${formatPence(b.totalPence)} in full and free ${b.seats} seat${b.seats === 1 ? "" : "s"}`} />
                      <SubmitButton className="btn btn-danger btn-sm" pendingText="Refunding…">Refund booking</SubmitButton>
                    </ActionForm>
                  </details>
                )}
              </div>
            </article>
          );
        })}
        {!bookings.length && <p className="notice">No bookings match.</p>}
      </div>

      {pages > 1 && (
        <nav className="flex gap-2" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => {
            const pq = new URLSearchParams(qs); pq.set("page", String(p));
            return <Link key={p} href={`/admin/bookings?${pq}`} className={`btn btn-sm ${p === page ? "btn-primary" : "btn-ghost"}`}>{p}</Link>;
          })}
        </nav>
      )}
    </div>
  );
}
