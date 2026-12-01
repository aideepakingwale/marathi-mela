"use client";

import { useFormStatus } from "react-dom";
import { usePendingForm } from "./sticky-action";
import type { ReactNode } from "react";

export function SubmitButton({ children, className = "btn btn-primary", pendingText = "Saving…" }: { children: ReactNode; className?: string; pendingText?: string }) {
  const status = useFormStatus();
  const ctx = usePendingForm();
  const pending = status.pending || ctx.pending;
  const disabled = pending || !ctx.ready;
  return (
    <button type="submit" className={className} disabled={disabled} aria-disabled={disabled}>
      {pending ? pendingText : children}
    </button>
  );
}

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  autoComplete?: string;
  spellCheck?: boolean;
  placeholder?: string;
  step?: string;
  min?: string | number;
  max?: string | number;
  className?: string;
  lang?: string;
};

export function Field({ name, label, hint, error, type = "text", className = "", ...rest }: FieldProps) {
  const id = `f-${name}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      {hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
      <input id={id} name={name} type={type} className="input" aria-invalid={!!error} aria-describedby={describedBy} {...rest} />
      {error && <p id={`${id}-err`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function TextArea({ name, label, hint, error, defaultValue, rows = 4, className = "", lang }: { name: string; label: string; hint?: string; error?: string; defaultValue?: string; rows?: number; className?: string; lang?: string }) {
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      {hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
      <textarea id={id} name={name} rows={rows} defaultValue={defaultValue} lang={lang} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} />
      {error && <p id={`${id}-err`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function Select({ name, label, options, defaultValue, error, hint, className = "" }: { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string; error?: string; hint?: string; className?: string }) {
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      {hint && <span className="field-hint">{hint}</span>}
      <select id={id} name={name} defaultValue={defaultValue} className="input" aria-invalid={!!error}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function Checkbox({ name, label, defaultChecked, error }: { name: string; label: ReactNode; defaultChecked?: boolean; error?: string }) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-2 cursor-pointer">
        <input id={id} name={name} type="checkbox" defaultChecked={defaultChecked} className="mt-1 h-5 w-5 accent-saffron" />
        <span>{label}</span>
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function FormMessage({ message, ok }: { message?: string; ok?: boolean }) {
  if (!message) return null;
  return <p className={ok ? "notice-ok" : "notice-error"} role={ok ? "status" : "alert"}>{message}</p>;
}
