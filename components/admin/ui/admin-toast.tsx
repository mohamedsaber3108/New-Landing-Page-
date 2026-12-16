"use client";

// LM-SHR-03: one toast area per admin page, inside .admin-app (no portal).
// Two live regions are always mounted and EMPTY when idle: role="status"
// (polite) for successes and role="alert" for errors. A toast is a plain div
// put inside the matching region, so screen readers announce the insert. Every
// toast says its kind in words ("Done" / "Problem"), never colour alone. A
// success stays at least 6 s and as long as the pointer or keyboard focus is on
// it; an error stays until it is closed. The close button is a real button.
// All toasts are cleared when the session ends (`active` turns false).
// Without a provider (a screen rendered alone in a test) the hook does nothing.
// shortcut: no focus move after close, no queue beyond TOAST_MAX; upgrade if
// a screen needs an undo action in the toast.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type FocusEvent, type ReactNode } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { toastCopy, type ToastCopy } from "@/lib/admin/toast-copy";

export type ToastKind = "success" | "error";
export type Toast = { id: number; kind: ToastKind; text: string };
export type ToastState = { next: number; items: Toast[] };
export type ToastAction = { type: "show"; kind: ToastKind; text: string } | { type: "close"; id: number } | { type: "clear" };

export const TOAST_MIN_MS = 6000;
export const TOAST_MAX = 3;

/** Pure: a blank text is ignored; the same text again replaces the old one (new id, so its timer restarts). */
export function toastReducer(state: ToastState, action: ToastAction): ToastState {
  if (action.type === "clear") return state.items.length ? { ...state, items: [] } : state;
  if (action.type === "close") return { ...state, items: state.items.filter((t) => t.id !== action.id) };
  const text = action.text.trim();
  if (!text) return state;
  const kept = state.items.filter((t) => !(t.kind === action.kind && t.text === text));
  return { next: state.next + 1, items: capToasts([...kept, { id: state.next, kind: action.kind, text }]) };
}

/**
 * At most TOAST_MAX toasts. R20 (PR 73 low): an error stays until it is closed, so
 * newer toasts push out the oldest SUCCESS first; only when every toast is an
 * error does the oldest error go.
 */
export function capToasts(items: Toast[]): Toast[] {
  const out = [...items];
  while (out.length > TOAST_MAX) {
    const i = out.findIndex((t) => t.kind === "success");
    out.splice(i >= 0 ? i : 0, 1);
  }
  return out;
}

/** Pure: an error, a hovered toast and a focused toast never close by themselves. */
export function holdsToast(hover: boolean, focus: boolean, kind: ToastKind): boolean {
  return hover || focus || kind === "error";
}

/** Pure scheduler: close after the 6 s minimum unless held. Returns a cancel function. */
export function scheduleClose(hold: boolean, close: () => void, ms: number = TOAST_MIN_MS): () => void {
  if (hold) return () => {};
  const timer = setTimeout(close, ms);
  return () => clearTimeout(timer);
}

type Api = { success: (text: string) => void; error: (text: string) => void };
const NONE: Api = { success: () => {}, error: () => {} };
const ToastContext = createContext<Api>(NONE);

/** Show a short action result: toast.success("Role changed") or toast.error("..."). */
export function useAdminToast(): Api {
  return useContext(ToastContext);
}

/**
 * R20 (PR 73 low): where focus goes after a toast is closed with its button (the
 * button itself disappears): the next toast's close button, else the previous
 * one, else the page's main area. Never left on a removed element.
 */
export function focusAfterClose(button: HTMLElement): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(".admin-toast-close"));
  const i = all.indexOf(button);
  const other = all[i + 1] ?? all[i - 1];
  if (other) return other;
  const main = document.querySelector<HTMLElement>("main");
  if (main && !main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  return main;
}

function ToastItem({ toast, copy, onClose }: { toast: Toast; copy: ToastCopy; onClose: (id: number) => void }) {
  const { id, kind, text } = toast;
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const error = kind === "error";
  const hold = holdsToast(hover, focus, kind);
  useEffect(() => scheduleClose(hold, () => onClose(id)), [hold, id, onClose]);
  return (
    <div
      className={`admin-toast admin-toast-${kind}`}
      data-kind={kind}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e: FocusEvent<HTMLDivElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false); }}
    >
      <div className="admin-toast-body">
        <span className="admin-toast-kind">{error ? copy.problem : copy.done}</span>
        <p className="admin-toast-text">{text}</p>
      </div>
      <button type="button" className="admin-toast-close" aria-label={copy.close} onClick={(e) => { const next = focusAfterClose(e.currentTarget); onClose(id); if (next) window.setTimeout(() => next.focus(), 0); }}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/** Props in, markup out. Both live regions are always there and empty when idle; toasts carry no role of their own. */
export function AdminToastView({ items, copy, onClose }: { items: Toast[]; copy: ToastCopy; onClose: (id: number) => void }) {
  const row = (toast: Toast) => <ToastItem key={toast.id} toast={toast} copy={copy} onClose={onClose} />;
  return (
    <div className="admin-toasts">
      <div className="admin-toasts-polite" role="status" aria-live="polite">
        {items.filter((t) => t.kind === "success").map(row)}
      </div>
      <div className="admin-toasts-alert" role="alert">
        {items.filter((t) => t.kind === "error").map(row)}
      </div>
    </div>
  );
}

/** `active` is false while nobody is signed in: every toast is cleared when it turns false. */
export function AdminToastProvider({ locale, active, children }: { locale: AdminLocale; active: boolean; children: ReactNode }) {
  const [state, dispatch] = useReducer(toastReducer, { next: 1, items: [] });
  // R20 (PR 73 low): a request that finishes after sign-out must not show a toast.
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);
  const api = useMemo<Api>(() => ({
    success: (text) => { if (activeRef.current) dispatch({ type: "show", kind: "success", text }); },
    error: (text) => { if (activeRef.current) dispatch({ type: "show", kind: "error", text }); },
  }), []);
  const close = useCallback((id: number) => dispatch({ type: "close", id }), []);
  useEffect(() => {
    if (!active) dispatch({ type: "clear" });
  }, [active]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <AdminToastView items={state.items} copy={toastCopy[locale]} onClose={close} />
    </ToastContext.Provider>
  );
}
