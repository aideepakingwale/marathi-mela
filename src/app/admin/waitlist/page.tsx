import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { FESTIVAL_SECTIONS, label } from "@/lib/constants";
import { updateWaitlistStatusAction } from "../festival-actions";
import { emailWaitlistAction } from "../email-actions";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form";

export const metadata = { title: "Waitlist" };
export const dynamic = "force-dynamic";

const STATUSES = ["WAITING", "CONTACTED", "BOOKED", "CLOSED"] as const;

export default async function WaitlistPage({ searchParams }: { searchParams: Promise<{ festival?: string; status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : undefined;
  const [festivals, rows] = await Promise.all([
    db.festival.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } }),
    db.festivalInterest.findMany({
      where: { festivalId: sp.festival || undefined, status },
      orderBy: { createdAt: "asc" }, take: 500,
      include: { user: { select: { name: true, email: true, phone: true } }, festival: { select: { title: true, sittings: { select: { id: true, label: true } } } } },
    }),
  ]);
  const demand = rows.filter((r) => r.status === "WAITING").reduce<Record<string, number>>((m, r) => {
    const k = r.offering ? label(FESTIVAL_SECTIONS, r.offering) : "Any seat";
    m[k] = (m[k] ?? 0) + r.partySize;
    return m;
  }, {});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Waitlist and interest</h1>
        <p className="text-muted">Guests who asked to be told when seats or a sold-out offering come free. Use it to decide whether to add a sitting or cook more. When seats free up, use <strong>Email: seats free</strong> to tell a guest; they’re marked as contacted.</p>
      </div>
      <form method="get" className="card p-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] items-end">
        <label className="block"><span className="block text-sm font-semibold mb-1">Festival</span>
          <select name="festival" defaultValue={sp.festival ?? ""} className="input">
            <option value="">All festivals</option>
            {festivals.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Status</span>
          <select name="status" defaultValue={status ?? ""} className="input">
            <option value="">Any</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
          </select>
        </label>
        <button className="btn btn-primary">Filter</button>
      </form>

      {Object.keys(demand).length > 0 && (
        <div className="grid gap-4 sm:grid-cols-4">
          {Object.entries(demand).map(([k, n]) => (
            <div key={k} className="card p-4"><p className="text-sm text-muted">Waiting for {k}</p><p className="text-2xl font-bold">{n} guests</p></div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Guest</th><th>Festival</th><th>Wants</th><th>Party</th><th>Note</th><th>Joined</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><span className="font-semibold">{r.user.name}</span><br /><span className="text-xs text-muted">{r.user.email}{r.user.phone ? ` · ${r.user.phone}` : ""}</span></td>
                <td>{r.festival.title}</td>
                <td>{r.offering ? label(FESTIVAL_SECTIONS, r.offering) : "Any seat"}{r.sittingId ? <><br /><span className="text-xs text-muted">{r.festival.sittings.find((s) => s.id === r.sittingId)?.label}</span></> : null}</td>
                <td>{r.partySize}</td>
                <td className="max-w-xs">{r.note ?? ""}</td>
                <td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                <td>
                  <form key={r.status} action={updateWaitlistStatusAction} className="flex gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <select name="status" defaultValue={r.status} className="input py-1" aria-label={`Status for ${r.user.name}`}>
                      {STATUSES.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
                    </select>
                    <button className="btn btn-ghost btn-sm">Save</button>
                  </form>
                  {(r.status === "WAITING" || r.status === "CONTACTED") && (
                    <ActionForm action={emailWaitlistAction} className="mt-2 space-y-1">
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className="btn btn-secondary btn-sm" pendingText="Sending…">{r.status === "CONTACTED" ? "Email again" : "Email: seats free"}</SubmitButton>
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="text-muted">Nobody is waiting.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
