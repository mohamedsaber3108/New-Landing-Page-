"use client";

// A row opened on the side (desktop) or on the whole screen (phone), with the tabs Details, Notes and
// Activity. Esc closes it, Tab stays inside it, and focus goes back to the row that opened it.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import type { AdminLocale } from "@/lib/admin/copy";
import { uiCopy } from "@/lib/admin/ui-copy";

export type DetailTab = { id: string; label: string; content: ReactNode };

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function DetailPanel({ open, locale, title, tabs, onClose }: { open: boolean; locale: AdminLocale; title: string; tabs: DetailTab[]; onClose: () => void }) {
  const u = uiCopy[locale];
  const ids = useId();
  const box = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [tab, setTab] = useState(tabs[0]?.id ?? "");

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const back = opener.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      if (back && document.contains(back)) back.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((t) => t.id === tab);
    // In a right-to-left page the arrows follow the reading direction.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(at + step + tabs.length) % tabs.length];
    setTab(next.id);
    window.setTimeout(() => document.getElementById(`${ids}-tab-${next.id}`)?.focus(), 0);
  };
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  return (
    <>
      <div className="admin-panel-backdrop" onClick={onClose} aria-hidden="true" />
      <aside ref={box} className="admin-detail" role="dialog" aria-modal="true" aria-labelledby={`${ids}-title`}>
        <header className="admin-detail-head">
          <h2 id={`${ids}-title`}>{title}</h2>
          <button type="button" className="admin-icon-button" onClick={onClose}><X size={18} aria-hidden="true" /><span className="sr-only">{u.close}</span></button>
        </header>
        <div role="tablist" aria-label={title} className="admin-detail-tabs" onKeyDown={onTabKey}>
          {tabs.map((t) => (
            <button
              key={t.id} id={`${ids}-tab-${t.id}`} type="button" role="tab" aria-selected={t.id === tab} aria-controls={`${ids}-panel-${t.id}`}
              tabIndex={t.id === tab ? 0 : -1} onClick={() => setTab(t.id)}
            >{t.label}</button>
          ))}
        </div>
        {current && <div id={`${ids}-panel-${current.id}`} role="tabpanel" aria-labelledby={`${ids}-tab-${current.id}`} className="admin-detail-body" tabIndex={0}>{current.content}</div>}
      </aside>
    </>
  );
}
