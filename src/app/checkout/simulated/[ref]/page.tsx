import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { simulatedAllowed } from "@/lib/payments";
import { formatPence } from "@/lib/money";
import { SubmitButton } from "@/components/form";
import { cancelPendingAction, simulatePaymentAction } from "@/app/bookings/actions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Checkout", robots: { index: false } };

export default async function SimulatedCheckout({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const user = await requireUser(`/checkout/simulated/${ref}`);
  if (!simulatedAllowed()) notFound();
  const booking = await db.booking.findUnique({ where: { reference: ref }, include: { festival: true, lines: true, offer: true } });
  if (!booking || booking.userId !== user.id || booking.paymentProvider !== "SIMULATED") notFound();
  if (booking.status !== "PENDING_PAYMENT") redirect(`/bookings/${ref}`);

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="card card-kath p-6 sm:p-8">
        <p className="notice text-sm"><strong>Test payment.</strong> Online card payment isn’t connected yet, so no money is taken. An admin can connect Stripe under Admin → Payments.</p>
        <h1 className="mt-5 text-3xl">Confirm and pay</h1>
        <p className="text-muted">{booking.festival.title} · {booking.reference}</p>
        <ul className="mt-4 space-y-1">
          {booking.lines.map((l) => (
            <li key={l.id} className="flex justify-between"><span>{l.quantity} × {l.name}</span><span>{formatPence(l.totalPence)}</span></li>
          ))}
          {booking.discountPence > 0 && <li className="flex justify-between text-leaf"><span>Offer{booking.offer ? `: ${booking.offer.name}` : ""}</span><span>−{formatPence(booking.discountPence)}</span></li>}
          {booking.pointsValuePence > 0 && <li className="flex justify-between text-leaf"><span>{booking.pointsRedeemed} points</span><span>−{formatPence(booking.pointsValuePence)}</span></li>}
          {booking.feePence > 0 && <li className="flex justify-between text-muted"><span>Booking fee</span><span>{formatPence(booking.feePence)}</span></li>}
          <li className="flex justify-between font-bold text-lg border-t border-sand pt-2"><span>Total</span><span>{formatPence(booking.totalPence)}</span></li>
        </ul>
        <form action={simulatePaymentAction} className="mt-6">
          <input type="hidden" name="reference" value={booking.reference} />
          <SubmitButton className="btn btn-primary w-full" pendingText="Confirming…">Pay {formatPence(booking.totalPence)} (test)</SubmitButton>
        </form>
        <form action={cancelPendingAction} className="mt-3">
          <input type="hidden" name="reference" value={booking.reference} />
          <button className="btn btn-secondary w-full" type="submit">Cancel and release seats</button>
        </form>
      </div>
    </div>
  );
}
