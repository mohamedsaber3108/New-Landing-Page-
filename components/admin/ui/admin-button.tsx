// LM-SHR-02: the admin button. Same classes as before, so styles do not change
// (44px minimum size comes from .admin-button and .admin-link-button in admin.css).
//   primary   -> "admin-button"
//   secondary -> "admin-button secondary"
//   danger    -> "admin-button danger"
//   link      -> "admin-link-button"
// type defaults to "button": a submit button must say type="submit".
import type { ButtonHTMLAttributes, Ref } from "react";

export type AdminButtonVariant = "primary" | "secondary" | "danger" | "link";

export const ADMIN_BUTTON_CLASS: Record<AdminButtonVariant, string> = {
  primary: "admin-button",
  secondary: "admin-button secondary",
  danger: "admin-button danger",
  link: "admin-link-button",
};

export function AdminButton({
  variant = "primary", type = "button", className, ref, ...rest
}: { variant?: AdminButtonVariant; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const base = ADMIN_BUTTON_CLASS[variant];
  return <button ref={ref} type={type} className={className ? `${base} ${className}` : base} {...rest} />;
}
