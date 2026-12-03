// POST /api/v1/admin/auth/setup (O19-L14d): the invited person sets a passphrase
// with the one-time link. Public by nature, like sign-in: per-IP rate limit and
// Origin check. A bad, used, expired or disabled-user token all get the SAME
// 404 and body. The normal sign-in and MFA set-up apply afterwards.
import { z } from "zod";
import { consumeInvite, findOpenInvite } from "./admin-staff-invite";
import { appendAudit } from "./audit";
import { fail, ok } from "./envelope";
import { rateLimit } from "./rate-limit";
import { hashPassphrase, passphraseProblem } from "./staff-password";
import { originAllowed, sha256Hex } from "./staff-session";

const schema = z.object({ token: z.string().max(256), passphrase: z.string().min(1).max(1024) });
const BAD_LINK = "This setup link is not valid or has ended. Ask a Super Admin for a new one.";

export async function setupAccount(request: Request, requestId: string): Promise<Response> {
  const limited = rateLimit(request, "staffSetup", requestId);
  if (limited) return limited;
  if (!originAllowed(request)) return fail({ code: "forbidden", message: "Request origin is not allowed.", requestId });

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail({ code: "bad_request", message: "Request body must be valid JSON.", requestId });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail({ code: "validation_failed", message: "A setup link and a passphrase are required.", requestId });
  const problem = passphraseProblem(parsed.data.passphrase);
  if (problem) return fail({ code: "validation_failed", message: problem, requestId });

  // O19-L14e: a refused try (bad, used, expired or disabled-user token) writes one best-effort
  // audit row: auth:setup, denied, anonymous. No token, hash, e-mail or user id. Awaited the same
  // way for every case; a failed write is swallowed, so the reply never changes.
  const bad = async () => {
    try {
      await appendAudit(request, { actor: { type: "anonymous" }, action: "auth:setup", result: "denied", requestId, reason: "setup link not valid" });
    } catch {
      // never changes the reply
    }
    return fail({ code: "not_found", message: BAD_LINK, requestId });
  };
  const tokenHash = await sha256Hex(parsed.data.token);
  const found = await findOpenInvite(tokenHash);
  if (!found.ok) return fail({ code: found.error.code, message: found.error.message, requestId });
  if (!found.invite) return bad();
  try {
    const passwordHash = await hashPassphrase(parsed.data.passphrase);
    const done = await consumeInvite(request, requestId, found.invite, tokenHash, passwordHash);
    if (!done.ok) return fail({ code: done.error.code, message: done.error.message, requestId });
    if (!done.changed) return bad();
    return ok({ done: true }, { requestId, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail({ code: "dependency_unavailable", message: "Staff account store is unavailable.", requestId });
  }
}
