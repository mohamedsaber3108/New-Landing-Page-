// Per-field error text for the public forms. The field gets aria-invalid and
// aria-describedby; the message sits under it. The span is aria-hidden so it does not
// become part of the label's accessible name (the label wraps the field), and
// aria-describedby still reads it when the field has focus.
import { fieldErrorText } from "./form-error";

type Locale = "en" | "ar";
type FieldErrors = Record<string, string[]> | undefined;

export const fieldErrorId = (idPrefix: string, name: string) => `${idPrefix}-${name}-error`;

/** Props to spread on the field: empty when the field has no error. */
export function fieldA11y(fieldErrors: FieldErrors, locale: Locale, name: string, idPrefix: string) {
  if (fieldErrorText(locale, fieldErrors, name) === null) return {};
  return { "aria-invalid": true as const, "aria-describedby": fieldErrorId(idPrefix, name) };
}

export function FieldError({ fieldErrors, locale, name, idPrefix }: { fieldErrors: FieldErrors; locale: Locale; name: string; idPrefix: string }) {
  const text = fieldErrorText(locale, fieldErrors, name);
  if (text === null) return null;
  return (
    <span id={fieldErrorId(idPrefix, name)} className="lead-hint lead-field-error" aria-hidden="true">
      {text}
    </span>
  );
}
