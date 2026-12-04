"use client";

// AdminDialog (LM-SHR-02; was Modal in components/admin/modal.tsx, same behaviour).
// Accessible modal dialog for the admin screens (step-up, session timeout, palette).
// Kept as our own code, not Radix Dialog: Radix portals the dialog out of .admin-app,
// so the .admin-main inert switch, data-autofocus and the alertdialog Escape-to-stay
// behaviour that the tests and e2e/admin.spec.mjs check would change.
//  - role="dialog" (or "alertdialog"), aria-modal, labelled by its heading.
//  - Focus moves into the dialog on open, Tab and Shift+Tab stay inside it,
//    Esc closes it (calls onClose), and focus returns to what had it before.
//  - The rest of the page is made inert while it is open.

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function AdminDialog({
  open,
  onClose,
  labelId,
  describedById,
  role = "dialog",
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelId: string;
  /** The dialog's message (required for alertdialog, review-023 #9). */
  describedById: string;
  role?: "dialog" | "alertdialog";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Who had focus BEFORE the dialog: read in a layout effect, which runs
  // before any child's passive effect (a child field may focus itself).
  const openerRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open) openerRef.current = document.activeElement as HTMLElement | null;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    const box = ref.current;
    const app = box?.closest(".admin-app")?.querySelector<HTMLElement>(".admin-main");
    app?.setAttribute("inert", "");
    const first = box?.querySelector<HTMLElement>("[data-autofocus]") ?? box?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      } else if (!box.contains(document.activeElement)) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      app?.removeAttribute("inert");
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="admin-modal-backdrop">
      <div ref={ref} className="admin-modal" role={role} aria-modal="true" aria-labelledby={labelId} aria-describedby={describedById}>
        {children}
      </div>
    </div>
  );
}
