// Loyalty scheme maths, kept pure so it can be unit tested.

export type SchemeRules = { enabled: boolean; pointsPerPound: number; pointValuePence: number; minRedeemPoints: number; maxRedeemPercent: number; expiryMonths: number };
export type Tier = { id: string; name: string; minLifetimePoints: number; multiplier: number; perks?: string | null; color?: string };

export function tierFor(lifetimePoints: number, tiers: Tier[]): Tier | null {
  return [...tiers].sort((a, b) => b.minLifetimePoints - a.minLifetimePoints).find((t) => lifetimePoints >= t.minLifetimePoints) ?? null;
}

export function nextTier(lifetimePoints: number, tiers: Tier[]): Tier | null {
  return [...tiers].sort((a, b) => a.minLifetimePoints - b.minLifetimePoints).find((t) => t.minLifetimePoints > lifetimePoints) ?? null;
}

/** Points earned on an amount actually paid (after discounts, excluding fees). */
export function pointsEarned(paidPence: number, rules: SchemeRules, multiplier = 1): number {
  if (!rules.enabled || paidPence <= 0) return 0;
  return Math.floor((paidPence / 100) * rules.pointsPerPound * multiplier);
}

/**
 * How many of the requested points can be used on an order, and what they're worth.
 * Points can pay for at most maxRedeemPercent of the order after any offer discount.
 */
export function redeemablePoints(requested: number, balance: number, orderPence: number, rules: SchemeRules): { points: number; valuePence: number; error?: string } {
  if (!rules.enabled || requested <= 0) return { points: 0, valuePence: 0 };
  if (requested > balance) return { points: 0, valuePence: 0, error: `You have ${balance} points` };
  if (requested < rules.minRedeemPoints) return { points: 0, valuePence: 0, error: `Use at least ${rules.minRedeemPoints} points at a time` };
  const capPence = Math.floor((orderPence * rules.maxRedeemPercent) / 100);
  const points = Math.min(requested, Math.floor(capPence / Math.max(1, rules.pointValuePence)));
  return { points, valuePence: points * rules.pointValuePence };
}

export function expiryDate(rules: SchemeRules, from = new Date()): Date | null {
  if (!rules.expiryMonths) return null;
  const d = new Date(from);
  d.setMonth(d.getMonth() + rules.expiryMonths);
  return d;
}

/** Balance = unexpired positive entries plus all spending. Never below zero. */
export function balanceOf(entries: { points: number; expiresAt: Date | null }[], now = new Date()): number {
  const sum = entries.reduce((s, e) => (e.points > 0 && e.expiresAt && e.expiresAt <= now ? s : s + e.points), 0);
  return Math.max(0, sum);
}

export function lifetimeEarned(entries: { points: number; kind: string }[]): number {
  return entries.filter((e) => e.kind === "EARN" || e.kind === "WELCOME").reduce((s, e) => s + e.points, 0) -
    entries.filter((e) => e.kind === "REVERSE").reduce((s, e) => s - e.points, 0);
}
