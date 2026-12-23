"use client";

// P7.1: the "?" button in every page header. It opens a short help panel for this screen, in the staff
// language. Esc closes it and focus goes back to the button. The help lives in the admin area only.
import { useEffect, useId, useRef, useState } from "react";
import { HelpCircle, X } from "lucide-react";
import type { AdminLocale } from "@/lib/admin/copy";
import type { AdminSection } from "@/lib/admin/nav";
import { helpCopy } from "@/lib/admin/help-copy";

export function AdminHelp({ section, screenName, locale }: { section: AdminSection; screenName: string; locale: AdminLocale }) {
  const H = helpCopy[locale];
  const ids = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // A new screen starts with the help closed.
  const [shownFor, setShownFor] = useState(section);
  if (shownFor !== section) { setShownFor(section); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button ref={button} type="button" className="admin-icon-button admin-help-button" aria-expanded={open} aria-controls={`${ids}-help`} onClick={() => setOpen((o) => !o)}>
        <HelpCircle size={18} aria-hidden="true" /><span className="sr-only">{H.button}</span>
      </button>
      <div id={`${ids}-help`} ref={panel} className="admin-help-panel" role="region" aria-labelledby={`${ids}-h`} tabIndex={-1} hidden={!open}>
        <div className="admin-help-head">
          <h2 id={`${ids}-h`}>{H.title(screenName)}</h2>
          <button type="button" className="admin-icon-button" onClick={() => { setOpen(false); button.current?.focus(); }}><X size={18} aria-hidden="true" /><span className="sr-only">{H.close}</span></button>
        </div>
        <ul>{H.points[section].map((p) => <li key={p}>{p}</li>)}</ul>
      </div>
    </>
  );
}
