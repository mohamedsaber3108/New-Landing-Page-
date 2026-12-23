// GET /api/v1/site-notices (P6): the announcement bar, the maintenance message and whether the contact form is open.
// Public, cached for 60 seconds. Never fails: on a store problem nothing is shown and the form stays open.
import { newRequestId, ok } from "@/lib/api/envelope";
import { readFlags } from "@/lib/api/site-flags";
import { buildNotices } from "@/lib/content/notices";
import { readPublishedOverrides } from "@/lib/content/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = newRequestId();
  let notices = buildNotices({}, {});
  try {
    notices = buildNotices(await readFlags(), await readPublishedOverrides());
  } catch {
    /* keep the quiet default */
  }
  return ok(notices, { requestId, headers: { "Cache-Control": "public, max-age=60" } });
}
