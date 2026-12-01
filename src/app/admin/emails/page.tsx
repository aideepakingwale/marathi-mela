import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { emailSetup } from "@/lib/mailer";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form";
import { sendTestEmailAction } from "../email-actions";
import { EMAIL_KINDS, EMAIL_STATUS } from "./labels";

export const metadata = { title: "Emails" };
export const dynamic = "force-dynamic";

const PAGE = 100;

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ kind?: string; status?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const kind = sp.kind && sp.kind in EMAIL_KINDS ? sp.kind : undefined;
  const status = sp.status && sp.status in EMAIL_STATUS ? sp.status : undefined;
  const q = sp.q?.trim().slice(0, 120) || undefined;
  const where = { kind, status, ...(q ? { OR: [{ to: { contains: q, mode: "insensitive" as const } }, { subject: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total, failed] = await Promise.all([
    db.emailLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, to: true, subject: true, kind: true, status: true, error: true, createdAt: true } }),
    db.emailLog.count({ where }),
    db.emailLog.count({ where: { status: "FAILED" } }),
  ]);
  const setup = emailSetup();
  const pages = Math.ceil(total / PAGE);
  const link = (p: number) => `/admin/emails?${new URLSearchParams({ ...(kind ? { kind } : {}), ...(status ? { status } : {}), ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Emails</h1>
        <p className="text-muted">Every email the site has sent to guests: booking confirmations with a calendar invite, refunds, reminders and waitlist alerts. Open one to see it as the guest did, or send it again.</p>
      </div>

      <section className="card p-5 space-y-3" aria-labelledby="setup-h">
        <h2 id="setup-h" className="text-xl">Sending</h2>
        {setup.ready ? (
          <p className="notice-ok">Email is on. Sending through Resend from <strong>{setup.from}</strong>.</p>
        ) : (
          <div className="notice">
            <p className="font-semibold">Email is off: nothing reaches guests yet.</p>
            <p className="text-sm mt-1">Emails are written to the log below instead, so you can check them. To send for real, create a free account at resend.com, verify your domain, then add these to the server’s <code>.env</code> and restart:</p>
            <pre className="mt-2 text-xs bg-white/70 rounded p-2 overflow-x-auto">{`RESEND_API_KEY="re_..."\nEMAIL_FROM="Marathi Mela <bookings@your-domain.co.uk>"`}</pre>
            <p className="text-sm mt-1">Guests’ replies go to the contact email in <Link href="/admin/content" className="underline">Site content</Link>.</p>
          </div>
        )}
        <ActionForm action={sendTestEmailAction} className="space-y-2">
          <SubmitButton className="btn btn-secondary btn-sm" pendingText="Sending…">Send a test email to me</SubmitButton>
        </ActionForm>
      </section>

      {failed > 0 && !status && (
        <p className="notice-error">{failed} email{failed === 1 ? " has" : "s have"} failed. <Link href="/admin/emails?status=FAILED" className="underline">Show failed emails</Link> and send them again.</p>
      )}

      <form method="get" className="card p-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] items-end">
        <label className="block"><span className="block text-sm font-semibold mb-1">Email address or subject</span>
          <input name="q" defaultValue={q ?? ""} className="input" />
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Type</span>
          <select name="kind" defaultValue={kind ?? ""} className="input">
            <option value="">All</option>
            {Object.entries(EMAIL_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Status</span>
          <select name="status" defaultValue={status ?? ""} className="input">
            <option value="">Any</option>
            {Object.entries(EMAIL_STATUS).map(([k, v]) => <option key={k} value={k}>{v.text}</option>)}
          </select>
        </label>
        <button className="btn btn-primary">Filter</button>
      </form>

      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>When</th><th>To</th><th>Type</th><th>Subject</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const st = EMAIL_STATUS[r.status] ?? { text: r.status, cls: "bg-sand" };
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                  <td>{r.to}</td>
                  <td className="whitespace-nowrap">{EMAIL_KINDS[r.kind] ?? r.kind}</td>
                  <td><Link href={`/admin/emails/${r.id}`} className="underline">{r.subject}</Link></td>
                  <td><span className={`badge ${st.cls}`}>{st.text}</span>{r.error && <span className="block text-xs text-muted max-w-xs">{r.error}</span>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={5} className="text-muted">No emails yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Pages">
          {page > 1 && <a href={link(page - 1)} className="btn btn-ghost btn-sm">← Newer</a>}
          <span className="text-sm text-muted self-center">Page {page} of {pages}</span>
          {page < pages && <a href={link(page + 1)} className="btn btn-ghost btn-sm">Older →</a>}
        </nav>
      )}
    </div>
  );
}
