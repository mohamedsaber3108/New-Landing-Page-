"use client";

// LM-SHR-03: one toast area per admin page, inside .admin-app (no portal).
// Success is role="status" (polite), an error is role="alert". Every toast says
// its kind in words ("Done" / "Problem"), never colour alone. A success stays
// at least 6 s and as long as the pointer or keyboard focus is on it; an error
// stays until it is closed. The close button is a real button (Enter, Space).
// Without a provider (a screen rendered alone in a test) the hook does nothing.
// shortcut: no focus move after close, no queue beyond TOAST_MAX; upgrade if
// a screen needs an undo action in the toast.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type FocusEvent, type ReactNode } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { toastCopy, type ToastCopy } from "@/lib/admin/toast-copy";

export type ToastKind = "success" | "error";
export type Toast = { id: number; kind: ToastKind; text: string };
export type ToastState = { next: number; items: Toast[] };
export type ToastAction = { type: "show"; kind: ToastKind; text: string } | { type: "close"; id: number };

export const TOAST_MIN_MS = 6000;
export const TOAST_MAX = 3;

/** Pure: a blank text is ignored; the same text again replaces the old one (new id, so its timer restarts). */
export function toastReducer(state: ToastState, action: ToastAction): ToastState {
  if (action.type === "close") return { ...state, items: state.items.filter((t) => t.id !== action.id) };
  const text = action.text.trim();
  if (!text) return state;
  const kept = state.items.filter((t) => !(t.kind === action.kind && t.text === text));
  return { next: state.next + 1, items: [...kept, { id: state.next, kind: action.kind, text }].slice(-TOAST_MAX) };
}

type Api = { success: (text: string) => void; error: (text: string) => void };
const NONE: Api = { success: () => {}, error: () => {} };
const ToastContext = createContext<Api>(NONE);

/** Show a short action result: toast.success("Role changed") or toast.error("..."). */
export function useAdminToast(): Api {
  return useContext(ToastContext);
}

function ToastItem({ toast, copy, onClose }: { toast: Toast; copy: ToastCopy; onClose: (id: number) => void }) {
  const { id, kind, text } = toast;
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const error = kind === "error";
  const hold = hover || focus || error;
  useEffect(() => {
    if (hold) return;
    const timer = window.setTimeout(() => onClose(id), TOAST_MIN_MS);
    return () => window.clearTimeout(timer);
  }, [hold, id, onClose]);
  return (
    <div
      className={`admin-toast admin-toast-${kind}`}
      role={error ? "alert" : "status"}
      aria-live={error ? "assertive" : "polite"}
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
      <button type="button" className="admin-toast-close" aria-label={copy.close} onClick={() => onClose(id)}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/** Props in, markup out. No role on the empty area, so an idle page has no extra live region. */
export function AdminToastView({ items, copy, onClose }: { items: Toast[]; copy: ToastCopy; onClose: (id: number) => void }) {
  return (
    <div className="admin-toasts">
      {items.map((toast) => <ToastItem key={toast.id} toast={toast} copy={copy} onClose={onClose} />)}
    </div>
  );
}

export function AdminToastProvider({ locale, children }: { locale: AdminLocale; children: ReactNode }) {
  const [state, dispatch] = useReducer(toastReducer, { next: 1, items: [] });
  const api = useMemo<Api>(() => ({
    success: (text) => dispatch({ type: "show", kind: "success", text }),
    error: (text) => dispatch({ type: "show", kind: "error", text }),
  }), []);
  const close = useCallback((id: number) => dispatch({ type: "close", id }), []);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <AdminToastView items={state.items} copy={toastCopy[locale]} onClose={close} />
    </ToastContext.Provider>
  );
}
