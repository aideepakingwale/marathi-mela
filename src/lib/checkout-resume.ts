// What to do when a guest comes back to pay for a booking whose Stripe checkout they already started.
// Kept apart from Stripe and the database so it can be tested.

export type ResumeStep =
  | { kind: "reuse"; url: string } // the checkout is still open: send them back to it
  | { kind: "paid" } // they already paid; the webhook may not have arrived yet
  | { kind: "waiting" } // paid by a method that settles later (e.g. bank debit): nothing to do but wait
  | { kind: "new" }; // the checkout has closed: start a fresh one

export function resumeStep(session: { status: string | null; payment_status: string; url: string | null } | null): ResumeStep {
  if (!session) return { kind: "new" };
  if (session.status === "open" && session.url) return { kind: "reuse", url: session.url };
  if (session.status === "complete") return session.payment_status === "paid" || session.payment_status === "no_payment_required" ? { kind: "paid" } : { kind: "waiting" };
  return { kind: "new" };
}

/** A booking can still be paid for while it is awaiting payment and its seats are still held. */
export function canResume(b: { status: string; holdExpiresAt: Date | null }, now = new Date()): boolean {
  return b.status === "PENDING_PAYMENT" && (!b.holdExpiresAt || b.holdExpiresAt > now);
}
