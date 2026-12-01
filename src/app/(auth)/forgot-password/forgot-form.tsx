"use client";

import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import { forgotPasswordAction } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ForgotForm() {
  const { state, pending, ready, formProps } = useStickyAction(forgotPasswordAction);
  const e = state.errors ?? {};
  return (
    <form {...formProps} className="mt-6 space-y-4" noValidate>
      <PendingProvider value={pending} ready={ready}>
        <FormMessage message={state.message} ok={state.ok} />
        <Field name="email" label="Email" type="email" autoComplete="email" required error={e.email} />
        <SubmitButton pendingText="Sending…" className="btn btn-primary w-full">Email me a link</SubmitButton>
      </PendingProvider>
    </form>
  );
}
