// LM-SHR-02: a native select with its label and error wired together.
// It renders a fragment (label, select, error), so it drops into the existing
// filter rows without a new wrapper. The error shows as text and is linked
// with aria-describedby, as Field does in admin-app.tsx.
// A caller's own aria-describedby (a hint line) is kept: the error id is added
// after it, never in its place. A caller's aria-invalid is kept unless there is
// an error (PR 72 review low).
import type { SelectHTMLAttributes } from "react";

export function AdminSelect({
  id, label, error, children, "aria-describedby": describedBy, "aria-invalid": invalid, ...rest
}: { id: string; label: string; error?: string } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">) {
  const describedByAll = [describedBy, error ? `${id}-error` : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select {...rest} id={id} aria-invalid={error ? true : invalid} aria-describedby={describedByAll}>
        {children}
      </select>
      {error && <p id={`${id}-error`} className="admin-error">{error}</p>}
    </>
  );
}
