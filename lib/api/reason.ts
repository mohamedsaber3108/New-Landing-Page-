// LM-ADM-13: server side of the reason rule (same limits as lib/admin/reason.ts).
import { z } from "zod";
import { REASON_MAX, REASON_MIN } from "@/lib/admin/reason";

export const reasonSchema = z.string().trim().min(REASON_MIN).max(REASON_MAX);
export const REASON_MESSAGE = `A reason of ${REASON_MIN} to ${REASON_MAX} characters is required.`;

/**
 * The export is a GET (a file download), so its reason travels in the
 * x-export-reason header, percent-encoded (Arabic cannot sit raw in a header),
 * and never in the URL. Returns the trimmed reason, or null.
 */
export function exportReason(request: Request): string | null {
  const raw = request.headers.get("x-export-reason");
  if (!raw) return null;
  try {
    const parsed = reasonSchema.safeParse(decodeURIComponent(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
