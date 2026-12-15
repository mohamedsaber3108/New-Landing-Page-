// GET /api/v1/flags (R14a): the public values of the site switches in lib/flags.ts.
// Booleans only, no names of people, no times. Never fails: on a store problem the
// built-in defaults are returned. Cached for 60 seconds, so a change shows within a minute.

import { newRequestId, ok } from "@/lib/api/envelope";
import { readFlags } from "@/lib/api/site-flags";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = newRequestId();
  return ok({ flags: await readFlags() }, { requestId, headers: { "Cache-Control": "public, max-age=60" } });
}
