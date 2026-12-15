// Privacy request workflow rules (ref 02 §10), shared by the admin route
// (lib/api/privacy-requests.ts, the authority) and the admin screen (to offer
// only allowed moves). No imports: safe in client code.

/**
 * Allowed status transitions. Terminal states (completed, rejected) accept no
 * further transition. A request may be rejected from any non-terminal state.
 * Normal progression moves forward; it may not skip straight to fulfilment.
 */
export const ALLOWED_TRANSITIONS: Readonly<Record<string, readonly string[]>> = {
  received: ["identity_verification", "in_review", "rejected"],
  identity_verification: ["in_review", "rejected"],
  in_review: ["action_in_progress", "completed", "rejected"],
  action_in_progress: ["completed", "rejected"],
  completed: [],
  rejected: [],
};

/** Statuses at which a disclosure/deletion action actually happens. */
export const FULFILMENT_STATUSES: ReadonlySet<string> = new Set(["action_in_progress", "completed"]);
/** Request types whose fulfilment discloses or deletes personal data. */
export const SENSITIVE_TYPES: ReadonlySet<string> = new Set(["access", "correction", "deletion"]);

/** Next statuses the screen may offer for a request, given its type and the identity check. */
export function nextStatuses(status: string, requestType: string, verified: boolean): string[] {
  return (ALLOWED_TRANSITIONS[status] ?? []).filter((s) => verified || !FULFILMENT_STATUSES.has(s) || !SENSITIVE_TYPES.has(requestType));
}
