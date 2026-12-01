import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { KathBorder } from "@/components/nauvari";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatPence } from "@/lib/money";
import { formatDate, formatDateTime, formatTime } from "@/lib/time";
import { Rangoli } from "@/components/motifs";
import { RefreshWhilePending } from "./refresh";
import { expireStaleHolds } from "@/lib/bookings";
import { cancelPendingAction, resumePaymentAction } from "../actions";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATUS: Record<string, { text: string; cls: string }> = {
  CONFIRMED: { text: "Confirmed", cls: "bg-leaf-light text-leaf" },
  PENDING_PAYMENT: { text: "Awaiting payment", cls: "bg-turmeric-light text-ink" },
  CANCELLED: { text: "Cancelled", cls: "bg-sand text-muted" },
  EXPIRED: { text: "Expired – not paid in time", cls: "bg-sand text-muted" },
  REFUNDED: { text: "Refunded", cls: "bg-sand text-muted" },
};

export default async function BookingPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ paid?: string; cancelled?: string; payerror?: string }> }) {
  const { ref } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/bookings/${ref}`);
  await expireStaleHolds(); // so a hold that has just run out shows as expired, not "pay now"
  const b = await db.booking.findUnique({ where: { reference: ref }, include: { festival: { include: { venue: true } }, sitting: true, lines: true, offer: true } });
  if (!b || (b.userId !== user.id && user.role !== "ADMIN")) notFound();
  const pendingAfterPay = b.status === "PENDING_PAYMENT" && sp.paid === "1";
  const st = STATUS[b.status] ?? { text: b.status, cls: "bg-sand" };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {pendingAfterPay && <RefreshWhilePending />}
      <div className="card overflow-hidden">
        <KathBorder height={30} />
        <div className="p-6 sm:p-8">
          {b.status === "CONFIRMED" && (
            <div className="flex items-center gap-4">
              <Rangoli size={70} />
              <div>
                <p lang="mr" className="font-display text-2xl text-saffron">धन्यवाद!</p>
                <h1 className="text-3xl">You’re booked in</h1>
              </div>
            </div>
          )}
          {b.status !== "CONFIRMED" && <h1 className="text-3xl">Booking {b.reference}</h1>}
          {pendingAfterPay && <p className="mt-4 notice" role="status">We’re confirming your payment with the bank. This page updates by itself.</p>}
          {b.status === "PENDING_PAYMENT" && !pendingAfterPay && (
            <p className="mt-4 notice" role="status">
              {sp.cancelled === "1" ? "Payment wasn’t finished. " : "This booking isn’t paid yet. "}
              Your seats are held until <strong>{b.holdExpiresAt ? formatTime(b.holdExpiresAt) : "shortly"}</strong>. Pay before then to keep them.
            </p>
          )}
          {sp.payerror === "1" && b.status === "PENDING_PAYMENT" && <p className="mt-4 notice-error" role="alert">We couldn’t open the payment page. Please try again in a moment. Nothing has been charged.</p>}
          {(b.status === "EXPIRED" || sp.payerror === "expired") && <p className="mt-4 notice" role="status">The time to pay ran out, so the seats were released and nothing was charged. <Link href={`/festivals/${b.festival.slug}`} className="underline font-semibold">Book again</Link></p>}

          <p className="mt-4"><span className={`badge ${st.cls}`}>{st.text}</span></p>
          <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="font-semibold">Reference</dt><dd className="font-mono text-lg tracking-wider">{b.reference}</dd>
            <dt className="font-semibold">Festival</dt><dd><Link className="underline" href={`/festivals/${b.festival.slug}`}>{b.festival.title}</Link></dd>
            <dt className="font-semibold">When</dt><dd>{formatDate(b.sitting.startsAt)}, {b.sitting.label} {formatTime(b.sitting.startsAt)}–{formatTime(b.sitting.endsAt)}</dd>
            <dt className="font-semibold">Where</dt><dd>{b.festival.venue.name}, {b.festival.venue.addressLine1}, {b.festival.venue.city} {b.festival.venue.postcode}</dd>
            {b.allergyNotes && (<><dt className="font-semibold">Allergies</dt><dd>{b.allergyNotes}</dd></>)}
          </dl>

          <h2 className="mt-8 text-xl">Receipt</h2>
          <ul className="mt-2 space-y-1">
            {b.lines.map((l) => <li key={l.id} className="flex justify-between"><span>{l.quantity} × {l.name}</span><span>{formatPence(l.totalPence)}</span></li>)}
            {b.discountPence > 0 && <li className="flex justify-between text-leaf"><span>Offer{b.offer ? `: ${b.offer.name}` : ""}</span><span>−{formatPence(b.discountPence)}</span></li>}
            {b.pointsValuePence > 0 && <li className="flex justify-between text-leaf"><span>{b.pointsRedeemed} loyalty points</span><span>−{formatPence(b.pointsValuePence)}</span></li>}
            {b.feePence > 0 && <li className="flex justify-between text-muted"><span>Booking fee</span><span>{formatPence(b.feePence)}</span></li>}
            <li className="flex justify-between font-bold border-t border-sand pt-2"><span>Total</span><span>{formatPence(b.totalPence)}</span></li>
          </ul>
          <p className="mt-2 text-xs text-muted">Booked {formatDateTime(b.createdAt)}. Prices include VAT where it applies.</p>

          {b.status === "CONFIRMED" && <p className="mt-6 notice-ok">Show this reference at the door. Please arrive 10 minutes before your sitting.</p>}
          {b.status === "CONFIRMED" && b.pointsEarned > 0 && <p className="mt-3 text-sm text-leaf">You earned <strong>{b.pointsEarned}</strong> loyalty points with this booking.</p>}
          {b.status === "CONFIRMED" && b.festival.instructions && (
            <div className="mt-6">
              <h2 className="text-xl">Before you come</h2>
              <ul className="mt-2 space-y-1">{b.festival.instructions.split("\n").filter(Boolean).map((l, i) => <li key={i} className="flex gap-2"><span className="text-saffron" aria-hidden>✦</span>{l}</li>)}</ul>
            </div>
          )}
          {b.festival.terms && (
            <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">Event terms you accepted</summary><p className="mt-2 whitespace-pre-line text-sm text-muted">{b.festival.terms}</p></details>
          )}
          {b.status === "PENDING_PAYMENT" && !pendingAfterPay && (
            <div className="mt-6 flex flex-wrap gap-3">
              <form action={resumePaymentAction}>
                <input type="hidden" name="reference" value={b.reference} />
                <button className="btn btn-primary" type="submit">Pay now · {formatPence(b.totalPence)}</button>
              </form>
              <form action={cancelPendingAction}>
                <input type="hidden" name="reference" value={b.reference} />
                <button className="btn btn-secondary" type="submit">Cancel booking</button>
              </form>
            </div>
          )}
          {b.festival.cancellationPolicy && b.status === "CONFIRMED" && <p className="mt-4 text-sm text-muted"><strong>Cancellation:</strong> {b.festival.cancellationPolicy} To cancel, reply to your confirmation email with your reference.</p>}
        </div>
      </div>
      <p className="mt-6 text-center"><Link href="/account" className="underline">All my bookings</Link></p>
    </div>
  );
}
