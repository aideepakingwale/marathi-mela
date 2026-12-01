"use client";

import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import { useState } from "react";
import { createBookingAction } from "./actions";
import { Checkbox, FormMessage, SubmitButton } from "@/components/form";
import { formatPence } from "@/lib/money";

type Ticket = { id: string; name: string; description: string | null; kind: string; pricePence: number; max: number; left: number | null };
type Sitting = { id: string; label: string; time: string; seatsLeft: number };
type Loyalty = { name: string; balance: number; min: number; valuePence: number; maxPercent: number } | null;

export function BookingForm(props: {
  festivalId: string; maxSeats: number; phone: string; feePence: number; holdMinutes: number;
  sittings: Sitting[]; tickets: Ticket[]; dishes: { id: string; name: string; checked: boolean }[]; loyalty: Loyalty;
}) {
  const { state, pending, ready, formProps } = useStickyAction(createBookingAction);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [sittingId, setSittingId] = useState(props.sittings.find((s) => s.seatsLeft > 0)?.id ?? "");
  const [usePoints, setUsePoints] = useState(false);
  const e = state.errors ?? {};

  const seats = props.tickets.filter((t) => t.kind === "ADMISSION").reduce((s, t) => s + (qty[t.id] ?? 0), 0);
  const subtotal = props.tickets.reduce((s, t) => s + (qty[t.id] ?? 0) * t.pricePence, 0);
  const seatsLeft = props.sittings.find((s) => s.id === sittingId)?.seatsLeft ?? 0;
  const seatLimit = Math.min(props.maxSeats, seatsLeft);

  // Points estimate (the server re-checks everything).
  const L = props.loyalty;
  const maxPointsForOrder = L ? Math.floor(Math.floor((subtotal * L.maxPercent) / 100) / Math.max(1, L.valuePence)) : 0;
  const pointsToUse = L && usePoints && L.balance >= L.min ? Math.min(L.balance, maxPointsForOrder) : 0;
  const pointsValue = L ? pointsToUse * L.valuePence : 0;
  const afterPoints = subtotal - pointsValue;
  const total = afterPoints > 0 ? afterPoints + props.feePence : 0;

  const set = (t: Ticket, n: number) => {
    const others = t.kind === "ADMISSION" ? seats - (qty[t.id] ?? 0) : 0;
    let cap = t.kind === "ADMISSION" ? Math.min(t.max, seatLimit - others) : Math.min(t.max, seats);
    if (t.left !== null) cap = Math.min(cap, t.left);
    setQty((q) => ({ ...q, [t.id]: Math.max(0, Math.min(n, cap)) }));
  };

  return (
    <form {...formProps} className="mt-4 space-y-5">
      <PendingProvider value={pending} ready={ready}>
      <FormMessage message={state.message} />
      <input type="hidden" name="festivalId" value={props.festivalId} />

      <fieldset>
        <legend className="field-label">Sitting</legend>
        <div className="space-y-2">
          {props.sittings.map((s) => (
            <label key={s.id} className={`flex items-center gap-3 rounded-xl border-2 p-3 ${sittingId === s.id ? "border-saffron bg-saffron-light/50" : "border-sand"} ${s.seatsLeft === 0 ? "opacity-50" : "cursor-pointer"}`}>
              <input type="radio" name="sittingId" value={s.id} checked={sittingId === s.id} disabled={s.seatsLeft === 0} onChange={() => setSittingId(s.id)} className="accent-saffron h-5 w-5" />
              <span className="flex-1"><span className="font-semibold">{s.label}</span> <span className="text-muted">{s.time}</span></span>
              <span className={`text-sm ${s.seatsLeft === 0 ? "text-[#a3122a]" : s.seatsLeft <= 10 ? "text-saffron font-semibold" : "text-leaf"}`}>{s.seatsLeft === 0 ? "Full" : `${s.seatsLeft} left`}</span>
            </label>
          ))}
        </div>
        {e.sittingId && <p className="field-error">{e.sittingId}</p>}
      </fieldset>

      <fieldset>
        <legend className="field-label">Tickets and offerings</legend>
        <ul className="space-y-3">
          {props.tickets.map((t) => {
            const soldOut = t.left === 0;
            return (
              <li key={t.id} className={`flex items-center gap-3 ${soldOut ? "opacity-50" : ""}`}>
                <div className="flex-1">
                  <p className="font-semibold leading-tight">{t.name}</p>
                  <p className="text-sm text-muted">
                    {formatPence(t.pricePence)}{t.kind === "ADDON" ? " · add-on per person" : ""}
                    {t.left !== null && <span className={`ml-1 font-semibold ${soldOut ? "text-[#a3122a]" : t.left <= 5 ? "text-saffron" : "text-leaf"}`}>· {soldOut ? "sold out" : `${t.left} left`}</span>}
                  </p>
                  {t.description && <p className="text-xs text-muted">{t.description}</p>}
                </div>
                <div className="flex items-center gap-1" role="group" aria-label={`${t.name} quantity`}>
                  <button type="button" className="btn btn-secondary btn-sm w-9 px-0" onClick={() => set(t, (qty[t.id] ?? 0) - 1)} aria-label={`Fewer ${t.name}`} disabled={soldOut}>−</button>
                  <output className="w-8 text-center font-semibold" aria-live="polite">{qty[t.id] ?? 0}</output>
                  <button type="button" className="btn btn-secondary btn-sm w-9 px-0" onClick={() => set(t, (qty[t.id] ?? 0) + 1)} aria-label={`More ${t.name}`} disabled={soldOut}>+</button>
                </div>
                <input type="hidden" name={`qty_${t.id}`} value={qty[t.id] ?? 0} />
              </li>
            );
          })}
        </ul>
        {e.items && <p className="field-error">{e.items}</p>}
      </fieldset>

      {props.dishes.length > 0 && (
        <details className="rounded-xl border border-sand p-3">
          <summary className="cursor-pointer font-semibold">♡ Dishes you’re looking forward to <span className="font-normal text-muted text-sm">(optional, helps our kitchen)</span></summary>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {props.dishes.map((d) => (
              <label key={d.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="interest" value={d.id} defaultChecked={d.checked} className="h-4 w-4 accent-saffron" />{d.name}
              </label>
            ))}
          </div>
        </details>
      )}

      <div>
        <label htmlFor="phone" className="field-label">Mobile number for the day</label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={props.phone} className="input" aria-invalid={!!e.phone} />
        {e.phone && <p className="field-error">{e.phone}</p>}
      </div>
      <div>
        <label htmlFor="allergyNotes" className="field-label">Allergies or dietary needs (optional)</label>
        <textarea id="allergyNotes" name="allergyNotes" rows={2} className="input" placeholder="For example: one guest has a peanut allergy" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="promoCode" className="field-label">Offer code (optional)</label>
          <input id="promoCode" name="promoCode" className="input uppercase" autoComplete="off" aria-invalid={!!e.promoCode} />
          {e.promoCode && <p className="field-error">{e.promoCode}</p>}
        </div>
        {L && (
          <div>
            <p className="field-label">{L.name} points</p>
            <p className="text-sm text-muted">You have <strong className="text-ink">{L.balance}</strong> points</p>
            {L.balance >= L.min ? (
              <label className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={usePoints} onChange={(ev) => setUsePoints(ev.target.checked)} className="h-4 w-4 accent-saffron" />
                Use points{pointsToUse > 0 ? ` (${pointsToUse} = ${formatPence(pointsValue)})` : ""}
              </label>
            ) : <p className="text-xs text-muted">Use from {L.min} points</p>}
            <input type="hidden" name="redeemPoints" value={pointsToUse} />
          </div>
        )}
      </div>

      <Checkbox name="acceptPolicy" error={e.acceptPolicy} label="I accept this event's terms and conditions, and I've read the menu allergens and cancellation policy." />

      <div className="rounded-xl bg-cream p-4 space-y-1">
        <p className="flex justify-between"><span>{seats} seat{seats === 1 ? "" : "s"}</span><span>{formatPence(subtotal)}</span></p>
        {pointsValue > 0 && <p className="flex justify-between text-sm text-leaf"><span>Points</span><span>−{formatPence(pointsValue)}</span></p>}
        {props.feePence > 0 && subtotal > 0 && <p className="flex justify-between text-sm text-muted"><span>Booking fee</span><span>{formatPence(props.feePence)}</span></p>}
        <p className="flex justify-between text-lg font-bold"><span>Total</span><span>{formatPence(total)}</span></p>
        <p className="text-xs text-muted">Offers you qualify for (early bird, groups, codes) are taken off on the next step. Prices include VAT where it applies. Seats are held for {props.holdMinutes} minutes while you pay.</p>
      </div>
      <SubmitButton className="btn btn-primary w-full text-lg" pendingText="Holding your seats…">Continue to payment</SubmitButton>
    </PendingProvider>
    </form>
  );
}
