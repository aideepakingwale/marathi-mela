"use client";

import Link from "next/link";
import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import { resetPasswordAction } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ResetForm({ token, email }: { token: string; email: string }) {
  const { state, pending, ready, formProps } = useStickyAction(resetPasswordAction);
  const e = state.errors ?? {};
  return (
    <form {...formProps} className="mt-6 space-y-4" noValidate>
      <PendingProvider value={pending} ready={ready}>
        <FormMessage message={state.message} />
        {state.message && <p className="text-sm"><Link href="/forgot-password" className="underline">Send me a new link</Link></p>}
        <input type="hidden" name="token" value={token} />
        {/* Lets password managers save the new password against the right account. */}
        <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
        <Field name="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters" required error={e.password} />
        <Field name="confirm" label="Type it again" type="password" autoComplete="new-password" required error={e.confirm} />
        <SubmitButton pendingText="Saving…" className="btn btn-primary w-full">Save and log in</SubmitButton>
      </PendingProvider>
    </form>
  );
}
