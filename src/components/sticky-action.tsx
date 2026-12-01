"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/lib/validation";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/**
 * Submit a form to a server action without React 19's automatic form reset.
 * With <form action={…}>, React clears every field once the action finishes, even when the server
 * rejects the input, so people lose what they typed. Submitting through onSubmit keeps it.
 */
export function useStickyAction(action: Action) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(data));
  };
  // Until the page's JavaScript is running, the form must not submit on its own: a plain browser
  // submission would send every field (including secrets such as API keys) in the address bar.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const formProps = { onSubmit, method: "post" as const, "data-ready": ready ? "" : undefined };
  return { state, onSubmit, pending, ready, formProps };
}

const PendingContext = createContext({ pending: false, ready: true });
export const usePendingForm = () => useContext(PendingContext);

/** Lets submit buttons inside know the form is saving, or not ready to submit yet. */
export function PendingProvider({ value, ready = true, children }: { value: boolean; ready?: boolean; children: ReactNode }) {
  return <PendingContext.Provider value={{ pending: value, ready }}>{children}</PendingContext.Provider>;
}
