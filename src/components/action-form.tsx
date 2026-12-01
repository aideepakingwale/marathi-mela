"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PendingProvider, useStickyAction } from "./sticky-action";
import type { FormState } from "@/lib/validation";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** Wraps an admin form: shows the action's message and field errors, and can clear itself after success. */
export function ActionForm({ action, children, className = "space-y-4", resetOnSuccess = false, labels = {} }: { action: Action; children: ReactNode; className?: string; resetOnSuccess?: boolean; labels?: Record<string, string> }) {
  const { state, pending, ready, formProps } = useStickyAction(action);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  const errors = Object.entries(state.errors ?? {});
  return (
    <form ref={ref} {...formProps} className={className} noValidate>
      <PendingProvider value={pending} ready={ready}>
      {state.message && <p className={state.ok ? "notice-ok" : "notice-error"} role={state.ok ? "status" : "alert"}>{state.message}</p>}
      {errors.length > 0 && (
        <div className="notice-error" role="alert">
          <p className="font-semibold">Please fix:</p>
          <ul className="list-disc pl-5 text-sm">
            {errors.map(([k, v]) => <li key={k}><strong>{labels[k] ?? k}:</strong> {v}</li>)}
          </ul>
        </div>
      )}
      {children}
      </PendingProvider>
    </form>
  );
}
