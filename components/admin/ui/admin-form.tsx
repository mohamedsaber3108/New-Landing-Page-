"use client";

// Form controls of the admin: each has a visible label, an optional hint and an error, and the control
// points to its hint and error with aria-describedby. Native elements underneath, so the keyboard and
// screen readers work without extra code (the date picker is the browser's own).
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

type Shell = { id: string; label: string; hint?: string; error?: string; required?: boolean };

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

function FieldShell({ id, label, hint, error, required, children }: Shell & { children: ReactNode }) {
  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      {hint && <p id={`${id}-hint`} className="admin-hint">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="admin-error" role="alert">{error}</p>}
    </div>
  );
}

export function TextField({ id, label, hint, error, required, ...input }: Shell & Omit<InputHTMLAttributes<HTMLInputElement>, "id">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      <input id={id} name={id} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} {...input} />
    </FieldShell>
  );
}

export function SelectField({ id, label, hint, error, required, children, ...select }: Shell & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      <select id={id} name={id} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} {...select}>{children}</select>
    </FieldShell>
  );
}

export function TextareaField({ id, label, hint, error, required, ...area }: Shell & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      <textarea id={id} name={id} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} {...area} />
    </FieldShell>
  );
}

/** The browser's own date picker: it is keyboard-usable and read out by screen readers. */
export function DateField(props: Shell & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type">) {
  return <TextField {...props} type="date" dir="ltr" />;
}

export function CheckboxField({ id, label, hint, error, ...input }: Shell & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type">) {
  return (
    <div className="admin-field admin-check">
      <input id={id} name={id} type="checkbox" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} {...input} />
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="admin-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="admin-error" role="alert">{error}</p>}
    </div>
  );
}

/** An on or off switch. The state is said in words (on, off) next to the knob, never by colour alone. */
export function Switch({ id, label, hint, checked, onChange, onText, offText, disabled }: {
  id: string; label: string; hint?: string; checked: boolean; onChange: (next: boolean) => void; onText: string; offText: string; disabled?: boolean;
}) {
  return (
    <div className="admin-field admin-switch-row">
      <span id={`${id}-label`}>{label}</span>
      {hint && <p id={`${id}-hint`} className="admin-hint">{hint}</p>}
      <button
        id={id} type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}
        className="admin-switch" disabled={disabled} onClick={() => onChange(!checked)}
      >
        <span className="admin-switch-knob" aria-hidden="true" />
        <span className="admin-switch-text">{checked ? onText : offText}</span>
      </button>
    </div>
  );
}
