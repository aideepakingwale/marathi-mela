"use client";

import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import Link from "next/link";
import { registerAction } from "../actions";
import { Checkbox, Field, FormMessage, SubmitButton } from "@/components/form";

export function RegisterForm({ next }: { next?: string }) {
  const { state, pending, ready, formProps } = useStickyAction(registerAction);
  const e = state.errors ?? {};
  return (
    <form {...formProps} className="mt-6 space-y-4" noValidate>
      <PendingProvider value={pending} ready={ready}>
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field name="name" label="Full name" autoComplete="name" required error={e.name} />
      <Field name="email" label="Email" type="email" autoComplete="email" required error={e.email} />
      <Field name="phone" label="Mobile number" type="tel" autoComplete="tel" hint="We'll only call about your booking" required error={e.phone} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters" required error={e.password} />
        <Field name="confirm" label="Confirm password" type="password" autoComplete="new-password" required error={e.confirm} />
      </div>
      <Checkbox name="marketingOptIn" label="Tell me about new festivals (about once a month). You can stop any time." />
      <Checkbox
        name="terms"
        error={e.terms}
        label={<>I agree to the <Link href="/terms" className="underline" target="_blank">booking terms</Link> and <Link href="/privacy" className="underline" target="_blank">privacy notice</Link>.</>}
      />
      <SubmitButton pendingText="Creating account…" className="btn btn-primary w-full">Create account</SubmitButton>
    </PendingProvider>
    </form>
  );
}
