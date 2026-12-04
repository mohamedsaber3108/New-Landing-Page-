// O19-L11b: Policies tab publish flow. Screen wiring is checked on the source
// text (no DOM here); the route is run for real for POST 401/403/step-up/audit.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  count: () => ({ kind: "count" }),
  ne: (col: unknown, value: unknown) => ({ kind: "ne", col, value }),
  lt: (col: unknown, value: unknown) => ({ kind: "lt", col, value }),
  lte: (col: unknown, value: unknown) => ({ kind: "lte", col, value }),
  gte: (col: unknown, value: unknown) => ({ kind: "gte", col, value }),
  isNull: (col: unknown) => ({ kind: "isNull", col }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as policiesRoute from "@/app/api/v1/admin/policies/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";
import { readFileSync } from "node:fs";
import { adminCopy } from "@/lib/admin/copy";
import { STEP_UP_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";

const read = (p: string) => readFileSync(p, "utf8");
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;

describe("policies publish screen wiring", () => {
  const comp = read("components/admin/admin-policy-publish.tsx");
  const list = read("components/admin/admin-policies.tsx");
  const app = read("components/admin/admin-app.tsx");

  it("only Super Admin has policies:publish, and it is a step-up permission", () => {
    expect(roleHas("super_admin", "policies:publish")).toBe(true);
    expect(roleHas("admin", "policies:publish")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("policies:publish");
  });

  it("the buttons show only with policies:publish", () => {
    expect(app).toContain('canPublish={user.permissions.includes("policies:publish")}');
    expect(list).toContain("{canPublish && (");
    expect(list).toContain("<AdminPolicyPublish");
    expect(list).toContain("canPublish = false");
    expect(list).not.toMatch(/method:\s*"POST"/);
  });

  it("publishes only the built-in version, with a reason and no content", () => {
    expect(comp).toContain('method: "POST"');
    expect(comp).toContain("publish(row.policyType, row.locale, row.baselineVersion, why)");
    expect(comp).toContain("JSON.stringify({ policyType, locale, version, reason })");
    expect(comp).not.toContain("content:");
  });

  it("history and preview use the existing GET with type and locale", () => {
    expect(comp).toContain("?type=${encodeURIComponent(row.policyType)}&locale=${encodeURIComponent(row.locale)}");
    expect(comp).toContain("&preview=builtin");
    expect(comp).toContain("h.locale === row.locale");
  });

  it("the confirm step names policy, language and version", () => {
    expect(comp).toContain("X.confirm(policy, lang, row.baselineVersion)");
    for (const l of ["en", "ar"] as const) {
      const s = adminCopy[l].policies.publish.confirm("POL", "LANG", "V1");
      expect(s).toContain("POL");
      expect(s).toContain("LANG");
      expect(s).toContain("V1");
    }
    expect(adminCopy.en.policies.publish.confirm("Terms of Use", "Arabic", "X")).toBe("Publish Terms of Use (Arabic) version X?");
  });

  it("when another release is live, the confirm names it and says it is replaced (judges PR #63)", () => {
    expect(comp).toContain("row.publishedVersion && row.publishedVersion !== row.baselineVersion && <p className=\"admin-error\" role=\"note\">{X.confirmReplaces(row.publishedVersion)}</p>");
    for (const l of ["en", "ar"] as const) expect(adminCopy[l].policies.publish.confirmReplaces("L9")).toContain("L9");
    expect(adminCopy.en.policies.publish.confirmReplaces("L9")).toMatch(/Live now: version L9\. Publishing replaces it/);
    expect(adminCopy.ar.policies.publish.confirmReplaces("L9")).toMatch(/[\u0600-\u06ff]/);
    expect(adminCopy.en.policies.publish.previewBuiltIn("B2")).toMatch(/built-in text, version B2/);
  });

  it("the confirm is the shared reason + preview step; focus moves in and Escape cancels", () => {
    expect(comp).toContain("<ReasonConfirm");
    expect(comp).toContain("onCancel={() => { setPanel(null); setNote(\"\"); publishBtn.current?.focus(); }}");
    const shared = read("components/admin/admin-reason-confirm.tsx");
    expect(shared).toContain("box.current?.focus()");
    expect(shared).toContain("e.key === \"Escape\"");
  });

  it("step-up: asks for a code and retries once; 401 ends the session", () => {
    expect(comp).toContain('body?.error?.code === "step_up_required"');
    expect(comp).toContain('if (r === "stepup" && !retried) { stepUp.current(() => void run(why, true)); return; }');
    expect(comp).toContain('if (r === "stepup" || r === "failed") { setNote(X.failed); return; }');
    expect(comp).toContain('if (r === "ended") { ended.current(); return; }');
    expect(comp).toContain("res.status === 400 || res.status === 409 || res.status === 422");
    expect(app).toContain("onStepUp={requestStepUp}");
  });

  it("the list is reloaded after a publish", () => {
    expect(comp).toContain("onPublished();");
    expect(list).toContain("onPublished={() => void load().then(apply)}");
  });

  it("publish copy has the same keys and Arabic text in both languages", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(adminCopy.ar.policies.publish)).toEqual(keys(adminCopy.en.policies.publish));
    const a = adminCopy.ar.policies.publish;
    for (const v of [a.history, a.preview, a.publish, a.confirmHint, a.refused, a.failed, ...Object.values(a.statuses)]) {
      expect(v).toMatch(/[\u0600-\u06ff]/);
    }
  });
});

// Real route: POST /api/v1/admin/policies (Super Admin, Origin check, step-up, audit).
const COOKIE = "s".repeat(40);
let ipn = 0;
const post = (body: unknown, cookie?: string) =>
  policiesRoute.POST(new Request("https://x.test/api/v1/admin/policies", {
    method: "POST",
    headers: {
      "Content-Type": "application/json", Origin: "https://x.test", "X-Real-IP": `10.97.0.${++ipn}`,
      ...(cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {}),
    },
    body: JSON.stringify(body),
  }));

async function seedSession(role: string, stepUpFresh: boolean) {
  const now = new Date();
  store.tables.staff_users = [{
    id: 1, email: `${role}@example.test`, displayName: role, role, passwordHash: "x", createdAt: now.toISOString(),
    disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: now.toISOString(),
  }];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: now.toISOString(), lastSeenAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 3_600_000).toISOString(), ipHash: null, userAgent: null, stage: "full",
    mfaVerifiedAt: stepUpFresh ? now.toISOString() : null,
  }];
}

const BODY = { policyType: "terms", locale: "ar", version: "v-test-1", reason: "yearly review" };

describe("admin policies POST (publish)", () => {
  beforeEach(() => {
    resetRateLimits();
    ENV.USAM_ADMIN_TOKEN = "p".repeat(48); // test-only value
    ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
    store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], policy_publications: [] };
  });

  it("no session is 401 and nothing is published", async () => {
    expect((await post(BODY)).status).toBe(401);
    expect(store.tables.policy_publications).toHaveLength(0);
  });

  it("Admin (no policies:publish) is 403", async () => {
    await seedSession("admin", true);
    expect((await post(BODY, COOKIE)).status).toBe(403);
    expect(store.tables.policy_publications).toHaveLength(0);
  });

  it("Super Admin without a fresh MFA check gets 403 step_up_required", async () => {
    await seedSession("super_admin", false);
    const r = await post(BODY, COOKIE);
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error?: { code?: string } }).error?.code).toBe("step_up_required");
    expect(store.tables.policy_publications).toHaveLength(0);
  });

  it("Super Admin with a fresh MFA check publishes: 201, one row, one audit entry", async () => {
    await seedSession("super_admin", true);
    const r = await post(BODY, COOKIE);
    expect(r.status).toBe(201);
    expect(store.tables.policy_publications).toHaveLength(1);
    expect(JSON.stringify(store.tables.admin_audit)).toContain("policies:publish");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(store.tables.policy_publications[0])).toContain("staff:1"); // published by
  });

  it("a publishedBy in the body is ignored: the stored value is the signed-in actor", async () => {
    await seedSession("super_admin", true);
    const r = await post({ ...BODY, publishedBy: "someone-else" }, COOKIE);
    expect(r.status).toBe(201);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(store.tables.policy_publications[0].publishedBy).toBe("staff:1");
    expect(JSON.stringify(store.tables)).not.toContain("someone-else");
  });

  it("preview=builtin shows the built-in text even when another release is live", async () => {
    await seedSession("super_admin", true);
    expect((await post({ ...BODY, content: { title: "LIVE TITLE ONLY" } }, COOKIE)).status).toBe(201);
    const getP = async (q: string) => {
      const r = await policiesRoute.GET(new Request(`https://x.test/api/v1/admin/policies?type=terms&locale=ar${q}`, {
        headers: { "X-Real-IP": `10.97.1.${++ipn}`, cookie: `${SESSION_COOKIE}=${COOKIE}` },
      }));
      expect(r.status).toBe(200);
      return JSON.stringify(((await r.json()) as { data: { policy: unknown } }).data.policy);
    };
    expect(await getP("&preview=1")).toContain("LIVE TITLE ONLY");
    const builtin = await getP("&preview=builtin");
    expect(builtin).not.toContain("LIVE TITLE ONLY");
    expect(builtin).not.toContain("v-test-1");
  });

  it("a missing, short or long reason is 422 and nothing is written", async () => {
    await seedSession("super_admin", true);
    for (const reason of [undefined, "", "    ", "abcd", "a".repeat(201), 12345]) {
      const r = await post({ policyType: "terms", locale: "ar", version: "v-test-1", reason }, COOKIE);
      expect(r.status, String(reason)).toBe(422);
    }
    expect(store.tables.policy_publications).toHaveLength(0);
    expect(store.tables.admin_audit).toHaveLength(0);
  });

  it("the reason is stored trimmed in the audit row", async () => {
    await seedSession("super_admin", true);
    expect((await post({ ...BODY, reason: "  new wording  " }, COOKIE)).status).toBe(201);
    const row = store.tables.admin_audit.find((a) => a.action === "policies:publish")!;
    expect(row.reason).toBe("new wording");
  });

  it("a bad body is refused before anything is written", async () => {
    await seedSession("super_admin", true);
    const r = await post({ ...BODY, policyType: "nope" }, COOKIE);
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.status).toBeLessThan(500);
    expect(store.tables.policy_publications).toHaveLength(0);
    expect(store.tables.admin_audit).toHaveLength(0);
  });
});
