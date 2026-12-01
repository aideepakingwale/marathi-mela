import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getScheme } from "@/lib/loyalty";
import { formatPence, penceToPoundsInput } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, SubmitButton } from "@/components/form";
import { adjustPointsAction, deleteTierAction, saveLoyaltySchemeAction, saveTierAction } from "../marketing-actions";

export const metadata = { title: "Loyalty scheme" };
export const dynamic = "force-dynamic";

export default async function LoyaltyPage() {
  await requireAdmin();
  const [scheme, tiers, totals, members, recent] = await Promise.all([
    getScheme(),
    db.loyaltyTier.findMany({ orderBy: { minLifetimePoints: "asc" } }),
    db.loyaltyEntry.groupBy({ by: ["kind"], _sum: { points: true } }),
    db.loyaltyEntry.groupBy({ by: ["userId"] }).then((r) => r.length),
    db.loyaltyEntry.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { user: { select: { name: true, email: true } } } }),
  ]);
  const sum = (k: string) => totals.find((t) => t.kind === k)?._sum.points ?? 0;
  const issued = sum("EARN") + sum("WELCOME");
  const redeemed = Math.max(0, -(sum("REDEEM") + sum("RETURN"))); // spent, less points handed back
  const outstanding = Math.max(0, totals.reduce((s, t) => s + (t._sum.points ?? 0), 0)); // before expiry

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl">Loyalty scheme designer</h1>
        <p className="text-muted">Set how customers earn and use points, and the tiers they climb.</p>
      </div>

      <dl className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[["Members with points", String(members)], ["Points issued", String(issued)], ["Points redeemed", String(redeemed)], ["Liability (unspent value)", formatPence(outstanding * scheme.pointValuePence)]].map(([k, v]) => (
          <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="text-2xl font-bold">{v}</dd></div>
        ))}
      </dl>

      <section>
        <h2 className="text-2xl mb-3">Scheme rules</h2>
        <ActionForm action={saveLoyaltySchemeAction} className="card card-kath p-6 space-y-4" labels={{ pointValue: "Point value", name: "Name" }}>
          <Checkbox name="enabled" label="Scheme is on" defaultChecked={scheme.enabled} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="name" label="Scheme name" defaultValue={scheme.name} />
            <Field name="nameMr" label="Name in Marathi" defaultValue={scheme.nameMr ?? ""} lang="mr" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="pointsPerPound" label="Points earned per £1" type="number" min={1} defaultValue={scheme.pointsPerPound} />
            <Field name="pointValue" label="Value of 1 point (£)" defaultValue={penceToPoundsInput(scheme.pointValuePence)} hint="e.g. 0.01 = 1p" />
            <Field name="welcomeBonus" label="Welcome bonus points" type="number" min={0} defaultValue={scheme.welcomeBonus} />
            <Field name="minRedeemPoints" label="Minimum points to use" type="number" min={0} defaultValue={scheme.minRedeemPoints} />
            <Field name="maxRedeemPercent" label="Most of a booking points can pay (%)" type="number" min={1} max={100} defaultValue={scheme.maxRedeemPercent} />
            <Field name="expiryMonths" label="Points expire after (months)" type="number" min={0} defaultValue={scheme.expiryMonths} hint="0 = never" />
          </div>
          <p className="text-sm text-muted">
            Currently: spend £30 → earn {30 * scheme.pointsPerPound} points, worth {formatPence(30 * scheme.pointsPerPound * scheme.pointValuePence)} back
            ({((scheme.pointsPerPound * scheme.pointValuePence) / 100 * 100).toFixed(1)}% return).
          </p>
          <SubmitButton>Save scheme</SubmitButton>
        </ActionForm>
      </section>

      <section>
        <h2 className="text-2xl mb-3">Tiers</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.id} className="card p-4" style={{ borderTop: `6px solid ${t.color}` }}>
              <ActionForm action={saveTierAction} className="space-y-3">
                <input type="hidden" name="id" value={t.id} />
                <Field name="name" label="Tier name" defaultValue={t.name} />
                <Field name="minLifetimePoints" label="Lifetime points to reach" type="number" min={0} defaultValue={t.minLifetimePoints} />
                <Field name="multiplier" label="Earning multiplier" defaultValue={t.multiplier} hint="1.25 = 25% more points" />
                <Field name="perks" label="Perks" defaultValue={t.perks ?? ""} />
                <Field name="color" label="Colour" type="color" defaultValue={t.color} />
                <SubmitButton className="btn btn-secondary btn-sm">Save tier</SubmitButton>
              </ActionForm>
              <form action={deleteTierAction} className="mt-2"><input type="hidden" name="id" value={t.id} /><button className="text-sm underline text-[#a3122a]">Delete tier</button></form>
            </div>
          ))}
          <div className="card p-4 border-dashed">
            <p className="font-semibold mb-2">Add a tier</p>
            <ActionForm action={saveTierAction} className="space-y-3" resetOnSuccess>
              <Field name="name" label="Tier name" />
              <Field name="minLifetimePoints" label="Lifetime points to reach" type="number" min={0} />
              <Field name="multiplier" label="Earning multiplier" defaultValue="1" />
              <Field name="perks" label="Perks" />
              <Field name="color" label="Colour" type="color" defaultValue="#0f5f6b" />
              <SubmitButton className="btn btn-primary btn-sm">Add tier</SubmitButton>
            </ActionForm>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl mb-3">Adjust a member’s points</h2>
          <ActionForm action={adjustPointsAction} className="card card-kath p-6 space-y-4" resetOnSuccess labels={{ email: "Email", points: "Points", note: "Reason" }}>
            <Field name="email" label="Customer email" type="email" />
            <Field name="points" label="Points (use minus to remove)" type="number" />
            <Field name="note" label="Reason" hint="Shown in the member's history" />
            <SubmitButton>Adjust points</SubmitButton>
          </ActionForm>
        </div>
        <div>
          <h2 className="text-2xl mb-3">Latest activity</h2>
          <ul className="card divide-y divide-sand">
            {recent.map((e) => (
              <li key={e.id} className="p-3 flex justify-between gap-3 text-sm">
                <span><strong>{e.user.name}</strong> · {e.kind.toLowerCase()} {e.note ? `· ${e.note}` : ""}<br /><span className="text-muted">{formatDateTime(e.createdAt)}</span></span>
                <span className={e.points > 0 ? "text-leaf font-semibold" : "text-[#a3122a] font-semibold"}>{e.points > 0 ? "+" : ""}{e.points}</span>
              </li>
            ))}
            {!recent.length && <li className="p-3 text-muted">No points activity yet.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
