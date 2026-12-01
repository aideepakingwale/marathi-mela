import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { hashResetToken } from "@/lib/reset-token";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

// Opening the page doesn't use up the link (email scanners often open links); only saving a new password does.
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const reset = token && token.length <= 200
    ? await db.passwordReset.findFirst({ where: { tokenHash: hashResetToken(token), usedAt: null, expiresAt: { gt: new Date() } }, select: { user: { select: { email: true } } } })
    : null;

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card card-kath p-6 sm:p-8">
        {reset ? (
          <>
            <h1 className="text-3xl">Choose a new password</h1>
            <p className="text-muted mt-1">For {reset.user.email}. Saving it logs you in and logs out any other devices.</p>
            <ResetForm token={token} email={reset.user.email} />
          </>
        ) : (
          <>
            <h1 className="text-3xl">This link has expired</h1>
            <p className="text-muted mt-2">Reset links work once, for an hour. Ask for a new one and use the newest email.</p>
            <p className="mt-6"><Link href="/forgot-password" className="btn btn-primary">Send me a new link</Link></p>
            <p className="text-sm mt-4"><Link href="/login" className="underline">← Back to log in</Link></p>
          </>
        )}
      </div>
    </div>
  );
}
