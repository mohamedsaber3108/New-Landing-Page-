// LM-NF-20: the send step of the enterprise and government forms, apart from
// the React state so each failure path can be tested without a browser.
//
// Success is ONLY a 200 or 201 answer that carries a reference. Everything else
// (network failure, 4xx, 5xx, 2xx without a reference, a body that is not JSON)
// is an error, and the form keeps what the visitor typed.
//
// Idempotency-Key: one key per form, reused on every retry of the same body, so
// a retry after a lost answer cannot make a second row (the server replays the
// first answer). A new key is made when
//   - the visitor changed the data (the server answers 409 for a changed body
//     under an old key), or
//   - our own API answered with an error envelope and status 500 or above: the
//     save was rolled back as one batch, and the old key stays reserved as
//     "processing" on the server, so a retry under it would be refused.
// shortcut: after a LOST answer the key is kept. If that request really failed with a 500,
// its reservation stays "processing" until lib/api/idempotency.ts treats it as stale (60 s).
// A retry inside that minute gets 409 in_flight (the form shows a wait-and-retry hint);
// after it, the same key is taken over and the retry succeeds.
// shortcut: the second rule relies on the API error envelope; if the server starts
// releasing the reservation on failure, the key can be kept in that case too.
import { formErrorText } from "./form-error";

type Locale = "en" | "ar";

export type SubmitResult =
  | { kind: "success"; reference: string; notificationStatus: string }
  | { kind: "error"; message: string; fieldErrors?: Record<string, string[]> };

export type KeyBox = { key: string; body: string | null };

export const newKeyBox = (): KeyBox => ({ key: crypto.randomUUID(), body: null });

export type FetchFn = (input: string, init: RequestInit) => Promise<Response>;

type Envelope = {
  data?: { reference?: unknown; notificationStatus?: unknown };
  error?: { code?: unknown; message?: string; fieldErrors?: Record<string, string[]> };
} | null;

export async function submitEnquiry(args: {
  fetchFn: FetchFn;
  box: KeyBox;
  payload: unknown;
  locale: Locale;
  required: string;
  offline: string;
}): Promise<SubmitResult> {
  const { fetchFn, box, payload, locale, required, offline } = args;
  const body = JSON.stringify(payload);
  if (box.body !== null && box.body !== body) box.key = crypto.randomUUID();
  box.body = body;

  try {
    const response = await fetchFn("/api/v1/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": box.key, "X-USAM-Locale": locale },
      body,
    });
    const json = (await response.json().catch(() => null)) as Envelope;

    const reference = json?.data?.reference;
    if ((response.status === 200 || response.status === 201) && typeof reference === "string" && reference !== "") {
      const ns = json?.data?.notificationStatus;
      return { kind: "success", reference, notificationStatus: typeof ns === "string" ? ns : "pending" };
    }

    if (response.status >= 500 && typeof json?.error?.code === "string") box.key = crypto.randomUUID();
    return {
      kind: "error",
      message: formErrorText(locale, response.status, json?.error?.message, required),
      fieldErrors: json?.error?.fieldErrors,
    };
  } catch {
    // The answer never arrived: the row may exist, so the key stays for the retry.
    return { kind: "error", message: offline };
  }
}
