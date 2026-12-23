"use client";

import { cloneElement, useCallback, useEffect, useId, useState, type ReactElement } from "react";

/**
 * A short hint for a control. It opens on hover and on keyboard focus, closes with Escape or when the
 * pointer leaves, and is tied to the control with aria-describedby (so a screen reader reads it too).
 */
export function Tooltip({ label, children }: { label: string; children: ReactElement<{ "aria-describedby"?: string }> }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);
  return (
    <span className="admin-tooltip-wrap" onMouseEnter={() => setOpen(true)} onMouseLeave={close} onFocus={() => setOpen(true)} onBlur={close}>
      {cloneElement(children, { "aria-describedby": id })}
      <span id={id} role="tooltip" className="admin-tooltip" hidden={!open}>{label}</span>
    </span>
  );
}
