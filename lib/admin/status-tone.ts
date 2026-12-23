// One mapping from every status in the admin to the five tones of StatusBadge (New, In progress, Waiting, Done, Failed).
import type { StatusTone } from "@/components/admin/ui/admin-status-badge";

const LEAD: Record<string, StatusTone> = { received: "new", triaged: "waiting", assigned: "progress", in_progress: "progress", resolved: "done", closed: "done" };
const PRIVACY: Record<string, StatusTone> = { received: "new", identity_verification: "waiting", in_review: "progress", action_in_progress: "progress", completed: "done", rejected: "failed" };
const OUTBOX: Record<string, StatusTone> = { pending: "waiting", delivering: "progress", delivered: "done", failed: "failed", dead_letter: "failed" };
const AUDIT: Record<string, StatusTone> = { success: "done", denied: "failed", failed: "failed" };

export const leadTone = (s: string): StatusTone => LEAD[s] ?? "waiting";
export const privacyTone = (s: string): StatusTone => PRIVACY[s] ?? "waiting";
export const outboxTone = (s: string): StatusTone => OUTBOX[s] ?? "waiting";
export const auditTone = (s: string): StatusTone => AUDIT[s] ?? "waiting";
