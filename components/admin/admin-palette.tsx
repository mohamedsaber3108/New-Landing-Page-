"use client";

// LM-ADM-14: command palette over the sections the role may open. Reuses Modal
// (focus trap, Escape, focus back to the opener, page inert). Combobox + listbox
// with aria-activedescendant; a live line says how many sections match.
import { useId, useState, type KeyboardEvent } from "react";
import type { AdminSection } from "@/lib/admin/copy";
import { filterSections } from "@/lib/admin/palette";
import type { PaletteCopy } from "@/lib/admin/palette-copy";
import { AdminDialog } from "./ui/admin-dialog";

export type PaletteItem = { section: AdminSection; label: string; group: string };

export function AdminPalette({ copy, items, onPick, onClose }: {
  copy: PaletteCopy; items: PaletteItem[]; onPick: (s: AdminSection) => void; onClose: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const found = filterSections(items.map((i) => i.section), query).flatMap((s) => items.filter((i) => i.section === s));
  const n = found.length;
  const at = n ? Math.min(active, n - 1) : 0;
  const optId = (s: AdminSection) => `${id}-o-${s}`;
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      if (!n) return;
      setActive(e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (at + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (n) onPick(found[at].section);
    }
  };
  return (
    <AdminDialog open onClose={onClose} labelId={`${id}-h`} describedById={`${id}-d`}>
      <h2 id={`${id}-h`}>{copy.title}</h2>
      <p id={`${id}-d`} className="admin-hint">{copy.hint} <span dir="ltr">{copy.shortcut}</span></p>
      <input
        type="text" className="admin-palette-input" role="combobox" aria-label={copy.label} aria-autocomplete="list"
        aria-expanded={n > 0} aria-controls={n ? `${id}-l` : undefined} aria-activedescendant={n ? optId(found[at].section) : undefined}
        value={query} autoComplete="off" spellCheck={false} data-autofocus=""
        onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown}
      />
      {n > 0 && (
        <ul id={`${id}-l`} role="listbox" aria-label={copy.title} className="admin-palette-list">
          {found.map((i, k) => (
            <li
              key={i.section} id={optId(i.section)} role="option" aria-selected={k === at} className="admin-palette-option"
              onMouseMove={() => setActive(k)} onClick={() => onPick(i.section)}
            >
              <span>{i.label}</span> <span className="admin-palette-group">{i.group}</span>
            </li>
          ))}
        </ul>
      )}
      <p role="status" aria-live="polite" className="admin-hint">{copy.count(n)}</p>
    </AdminDialog>
  );
}
