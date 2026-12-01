import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form";
import { resendEmailAction } from "../../email-actions";
import { EMAIL_KINDS, EMAIL_STATUS } from "../labels";

export const metadata = { title: "Email" };
export const dynamic = "force-dynamic";

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const e = await db.emailLog.findUnique({ where: { id } });
  if (!e) notFound();
  const booking = e.bookingId ? await db.booking.findUnique({ where: { id: e.bookingId }, select: { reference: true } }) : null;
  const st = EMAIL_STATUS[e.status] ?? { text: e.status, cls: "bg-sand" };
  let files: string[] = [];
  try {
    files = e.attachments ? (JSON.parse(e.attachments) as { filename: string }[]).map((a) => a.filename) : [];
  } catch {
    files = [];
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/admin/emails" className="text-sm underline text-muted">← Emails</Link>
      <div>
        <h1 className="text-2xl">{e.subject}</h1>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="font-semibold">To</dt><dd>{e.to}</dd>
          {e.replyTo && (<><dt className="font-semibold">Replies go to</dt><dd>{e.replyTo}</dd></>)}
          <dt className="font-semibold">Type</dt><dd>{EMAIL_KINDS[e.kind] ?? e.kind}</dd>
          <dt className="font-semibold">When</dt><dd>{formatDateTime(e.createdAt)}</dd>
          <dt className="font-semibold">Status</dt><dd><span className={`badge ${st.cls}`}>{st.text}</span>{e.error && <span className="ml-2 text-muted">{e.error}</span>}</dd>
          {booking && (<><dt className="font-semibold">Booking</dt><dd><Link href={`/bookings/${booking.reference}`} className="underline font-mono">{booking.reference}</Link></dd></>)}
          {files.length > 0 && (<><dt className="font-semibold">Attached</dt><dd>{files.join(", ")}</dd></>)}
        </dl>
      </div>
      {e.kind === "PASSWORD_RESET" ? (
        <p className="text-sm text-muted">The reset link is removed from the log for safety, so this email can’t be sent again. The guest can ask for a new link from “Forgot your password?” on the log-in page.</p>
      ) : (
        <ActionForm action={resendEmailAction} className="space-y-2">
          <input type="hidden" name="id" value={e.id} />
          <SubmitButton className="btn btn-secondary btn-sm" pendingText="Sending…">Send again</SubmitButton>
        </ActionForm>
      )}
      <section aria-labelledby="preview-h" className="space-y-2">
        <h2 id="preview-h" className="text-xl">As the guest sees it</h2>
        {/* Sandboxed: the email's HTML can't run scripts or reach this page. */}
        <iframe title={`Preview of: ${e.subject}`} srcDoc={e.html} sandbox="" className="w-full h-[720px] rounded-xl border border-sand bg-white" />
      </section>
      <details>
        <summary className="cursor-pointer font-semibold">Plain-text version</summary>
        <pre className="mt-2 whitespace-pre-wrap text-sm card p-4">{e.text}</pre>
      </details>
    </div>
  );
}
