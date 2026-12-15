// Error text for the public forms (order 017 full Arabic). The API answers in
// English; an Arabic visitor gets Arabic text chosen by HTTP status instead.
// English keeps the server message.
const AR = {
  tooMany: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
  failed: "حدث خطأ من جهتنا. حاول مرة أخرى بعد قليل.",
  // 409: the same key is still being saved, or was already used with other text.
  conflict: "تم إرسال هذا الطلب من قبل أو ما زال قيد الحفظ. انتظر قليلًا ثم حاول مرة أخرى، وإذا غيّرت النص فأرسله من جديد.",
  field: "تحقق من هذا الحقل ثم حاول مرة أخرى.",
} as const;

const EN_CONFLICT_HINT =
  "This was already sent or is still being saved. Wait a moment, then try again; if you changed the text, send it again.";

export function formErrorText(locale: "en" | "ar", status: number, serverMessage: string | undefined, fallback: string): string {
  if (locale !== "ar") {
    // 409: the plain hint only. The server text ("Idempotency-Key ... being processed")
    // said the same thing twice in technical words (PR 88 review low).
    if (status === 409) return EN_CONFLICT_HINT;
    return serverMessage ?? fallback;
  }
  if (status === 409) return AR.conflict;
  if (status === 429) return AR.tooMany;
  if (status >= 400 && status < 500) return fallback;
  return AR.failed;
}

/**
 * Text for one field from the API's fieldErrors, or null when it has none. The API key is the
 * field name, or "structured.<name>" for the enterprise/government block. Arabic gets a fixed
 * Arabic sentence (the API messages are English); English keeps the server text.
 */
export function fieldErrorText(
  locale: "en" | "ar",
  fieldErrors: Record<string, string[]> | undefined,
  name: string,
): string | null {
  const list = fieldErrors?.[name] ?? fieldErrors?.[`structured.${name}`];
  if (!Array.isArray(list) || list.length === 0) return null;
  return locale === "ar" ? AR.field : list.filter((m) => typeof m === "string").join(" ");
}

/**
 * R20 (PR 88 low): after a failed send, move focus to the first field the server
 * marked invalid (aria-invalid="true"), so the person lands where to fix it.
 * With no field errors, focus goes to the error message at the top of the form
 * (it has role=alert, so it is announced either way).
 */
export function focusFirstProblem(errorEl: HTMLElement | null): void {
  if (!errorEl) return;
  // The error sits inside the form, or just before it (contact and enquiry forms).
  const form = errorEl.closest("form") ?? errorEl.parentElement?.querySelector("form") ?? null;
  const bad = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
  (bad ?? errorEl).focus();
}
