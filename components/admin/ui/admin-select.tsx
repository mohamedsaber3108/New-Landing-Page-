// LM-SHR-02: a native select with its label and error wired together.
// It renders a fragment (label, select, error), so it drops into the existing
// filter rows without a new wrapper. The error shows as text and is linked
// with aria-describedby, as Field does in admin-app.tsx.
import type { SelectHTMLAttributes } from "react";

export function AdminSelect({
  id, label, error, children, ...rest
}: { id: string; label: string; error?: string } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select {...rest} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
        {children}
      </select>
      {error && <p id={`${id}-error`} className="admin-error">{error}</p>}
    </>
  );
}
