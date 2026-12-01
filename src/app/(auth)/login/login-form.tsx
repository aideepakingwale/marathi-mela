"use client";

import Link from "next/link";
import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import { loginAction } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function LoginForm({ next }: { next?: string }) {
  const { state, pending, ready, formProps } = useStickyAction(loginAction);
  const e = state.errors ?? {};
  return (
    <form {...formProps} className="mt-6 space-y-4" noValidate>
      <PendingProvider value={pending} ready={ready}>
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field name="email" label="Email" type="email" autoComplete="email" required error={e.email} />
      <Field name="password" label="Password" type="password" autoComplete="current-password" required error={e.password} />
      <p className="text-sm text-right -mt-2"><Link href="/forgot-password" className="underline text-muted">Forgot your password?</Link></p>
      <SubmitButton pendingText="Logging in…" className="btn btn-primary w-full">Log in</SubmitButton>
    </PendingProvider>
    </form>
  );
}
