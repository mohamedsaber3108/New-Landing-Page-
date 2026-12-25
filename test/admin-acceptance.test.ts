// LM-TST-04: admin acceptance scenarios S-01..S-14 (list in docs/acceptance/admin-scenarios.md).
// FakeStore tests through the real route handlers and real sessions (cookie rows in the store).
// S-05 and the real-SQL half of S-04 are in test/admin-acceptance-sql.test.ts.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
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
  or: (...parts: unknown[]) => ({ kind: "or", parts }),
  exists: (q: unknown) => ({ kind: "exists", q }),
  not: (part: unknown) => ({ kind: "not", part }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray, ...vals: unknown[]) => ({ _sql: strings.join(""), vals, as() { return this; } }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as auditRoute from "@/app/api/v1/admin/audit/route";
import * as overviewRoute from "@/app/api/v1/admin/overview/route";
import * as usageRoute from "@/app/api/v1/usage/route";
import * as healthRoute from "@/app/api/v1/admin/health/route";
import * as staffRoute from "@/app/api/v1/admin/staff/route";
import * as staffInviteRoute from "@/app/api/v1/admin/staff/invite/route";
import * as consentRoute from "@/app/api/v1/admin/consent/route";
import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import * as exportRoute from "@/app/api/v1/admin/leads/export/route";
import * as assignRoute from "@/app/api/v1/admin/leads/assign/route";
import * as notesRoute from "@/app/api/v1/admin/leads/notes/route";
import * as outboxListRoute from "@/app/api/v1/admin/outbox/route";
import * as policiesRoute from "@/app/api/v1/admin/policies/route";
import * as outboxProcessRoute from "@/app/api/v1/admin/outbox/process/route";
import * as outboxRetryRoute from "@/app/api/v1/admin/outbox/retry/route";
import * as policyDraftRoute from "@/app/api/v1/admin/policies/draft/route";
import * as flagsRoute from "@/app/api/v1/admin/flags/route";
import * as faqContentRoute from "@/app/api/v1/admin/content/faq/route";
import * as feedbackRoute from "@/app/api/v1/admin/feedback/route";
import * as pricingRoute from "@/app/api/v1/admin/pricing/route";
import * as fxRoute from "@/app/api/v1/admin/fx/route";
import * as entryContentRoute from "@/app/api/v1/admin/content/entry/route";
import * as staffReissueRoute from "@/app/api/v1/admin/staff/invite/reissue/route";
import * as staffResetRoute from "@/app/api/v1/admin/staff/reset/route";
import * as privacyRoute from "@/app/api/v1/admin/privacy-requests/route";
import { ListStatus } from "@/components/admin/admin-state";
import { adminCopy } from "@/lib/admin/copy";
import { readOverview } from "@/lib/api/admin-overview";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const original = { token: ENV.USAM_ADMIN_TOKEN, key: ENV.USAM_AUDIT_HMAC_KEY };
const TOKEN = "a".repeat(48); // test-only value, not a secret
const ORIGIN = "https://x.test";
const MARK = "acceptance.private@example.org"; // must never appear in a refusal
const iso = () => new Date().toISOString();

type Handler = (request: Request) => Promise<Response>;
type Read = { name: string; key: keyof typeof ROUTE_PERMISSIONS; path: string; handler: Handler };
const READS: Read[] = [
  { name: "leads", key: "GET /api/v1/admin/leads", path: "/api/v1/admin/leads", handler: leadsRoute.GET },
  { name: "export", key: "GET /api/v1/admin/leads/export", path: "/api/v1/admin/leads/export", handler: exportRoute.GET },
  { name: "assignees", key: "GET /api/v1/admin/leads/assign", path: "/api/v1/admin/leads/assign", handler: assignRoute.GET },
  { name: "lead notes", key: "GET /api/v1/admin/leads/notes", path: "/api/v1/admin/leads/notes?leadId=1", handler: notesRoute.GET },
  { name: "privacy", key: "GET /api/v1/admin/privacy-requests", path: "/api/v1/admin/privacy-requests", handler: privacyRoute.GET },
  { name: "consent", key: "GET /api/v1/admin/consent", path: "/api/v1/admin/consent", handler: consentRoute.GET },
  { name: "outbox", key: "GET /api/v1/admin/outbox", path: "/api/v1/admin/outbox", handler: outboxListRoute.GET },
  { name: "policies", key: "GET /api/v1/admin/policies", path: "/api/v1/admin/policies?type=terms", handler: policiesRoute.GET },
  { name: "policy draft", key: "GET /api/v1/admin/policies/draft", path: "/api/v1/admin/policies/draft?type=terms&locale=en", handler: policyDraftRoute.GET },
  { name: "audit", key: "GET /api/v1/admin/audit", path: "/api/v1/admin/audit", handler: auditRoute.GET },
  { name: "overview", key: "GET /api/v1/admin/overview", path: "/api/v1/admin/overview", handler: overviewRoute.GET },
  { name: "usage", key: "GET /api/v1/usage", path: "/api/v1/usage", handler: usageRoute.GET },
  { name: "health", key: "GET /api/v1/admin/health", path: "/api/v1/admin/health", handler: healthRoute.GET },
  { name: "staff", key: "GET /api/v1/admin/staff", path: "/api/v1/admin/staff", handler: staffRoute.GET },
  { name: "flags", key: "GET /api/v1/admin/flags", path: "/api/v1/admin/flags", handler: flagsRoute.GET },
  { name: "faq text", key: "GET /api/v1/admin/content/faq", path: "/api/v1/admin/content/faq?locale=en", handler: faqContentRoute.GET },
  { name: "page feedback", key: "GET /api/v1/admin/feedback", path: "/api/v1/admin/feedback", handler: feedbackRoute.GET },
  { name: "plans", key: "GET /api/v1/admin/pricing", path: "/api/v1/admin/pricing", handler: pricingRoute.GET },
  { name: "exchange rates", key: "GET /api/v1/admin/fx", path: "/api/v1/admin/fx", handler: fxRoute.GET },
  { name: "page text", key: "GET /api/v1/admin/content/entry", path: "/api/v1/admin/content/entry?key=home", handler: entryContentRoute.GET },
];
// Written out on purpose (independent of roleHas); S-01 also checks it against staff-permissions.
const DENIED: Record<string, string[]> = {
  lead_inbox_agent: ["export", "privacy", "consent", "outbox", "policies", "policy draft", "audit", "health", "staff", "flags", "faq text", "page text", "page feedback", "plans", "exchange rates"],
  admin: ["staff", "flags"],
  super_admin: [],
};
const CONTROLS = ["leads", "overview"]; // allowed reads proven to answer 200 on FakeStore

let ip = 0;
let nextId = 0;
function req(path: string, o: { method?: string; cookie?: string; token?: string; origin?: string | null; body?: unknown; reason?: string | null } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": `10.95.${Math.floor(++ip / 250)}.${(ip % 250) + 1}` };
  if (o.origin !== null) headers.origin = o.origin ?? ORIGIN;
  if (o.cookie) headers.cookie = `${SESSION_COOKIE}=${o.cookie}`;
  if (o.token !== undefined) headers["x-admin-token"] = o.token;
  if (path.includes("/export") && o.reason !== null) headers["x-export-reason"] = encodeURIComponent(o.reason ?? "acceptance check");
  return new Request(`${ORIGIN}${path}`, {
    method: o.method ?? "GET",
    headers,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
}

/** A staff user and a live session row (what a real sign-in leaves in the store). */
async function login(role: string, o: { stepUp?: boolean; mfa?: boolean; stage?: string } = {}) {
  const id = ++nextId;
  const cookie = `c${id}${"x".repeat(40)}`;
  const t = iso();
  store.tables.staff_users.push({
    passwordHash: "x", failedCount: 0, mfaLastStep: 0, mfaSecretEnc: "v1:x:y", id, email: `${role}${id}@example.test`, displayName: role,
    role, createdAt: t, disabledAt: null, lockedUntil: null, mfaEnabledAt: o.mfa === false ? null : t,
  });
  store.tables.staff_sessions.push({
    id: await sha256Hex(cookie), userId: id, createdAt: t, lastSeenAt: t, expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ipHash: null, userAgent: null, stage: o.stage ?? "full", mfaVerifiedAt: o.stepUp === false ? null : t,
  });
  return { id, cookie };
}

const roleOf = (id: number) => (store.tables.staff_users.find((u) => u.id === id) as { role: string }).role;
const audit = () => store.tables.admin_audit as { action: string; result: string; actorId: number | null; role: string | null; afterJson: string | null }[];
const exportAudit = () => audit().filter((a) => a.action === "leads:export" && a.result === "success");
const errorOf = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code;

async function expectRefusal(res: Response, status: number) {
  expect(res.status).toBe(status);
  const text = await res.text();
  expect(text).not.toContain("acceptance.private");
  expect(Object.keys(JSON.parse(text) as object)).toEqual(["error"]);
}

beforeEach(() => {
  resetRateLimits();
  nextId = 0;
  delete ENV.USAM_ADMIN_TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40); // test-only
  store.tables = {
    ...store.tables,
    enquiries: [{
      id: 1, reference: "USAM-E00001", createdAt: "2026-11-30 10:00:00", kind: "general", status: "received", name: "Acceptance Person", email: MARK,
      organization: null, message: "private message", locale: "en", marketingOptIn: false, phone: null, role: null, country: null, userId: "u_acc",
    }],
    privacy_requests: [{
      id: 1, reference: "PRQ-ACC001", createdAt: "2026-12-02 10:00:00", requestType: "access", status: "received", identityVerified: false, name: "Acceptance Person",
      email: MARK, relatedReference: null, locale: "en", message: "private", userId: "u_acc", staffNote: null, assignedTo: null,
    }],
    consent_events: [{ id: 1, eventType: "marketing_consent", purpose: "marketing_updates", status: "granted", policyType: null, policyVersion: null, actor: "anon:acc", subjectRef: "USAM-E00001", locale: "en", detail: null }],
    idempotency_keys: [], outbox_events: [], policy_publications: [], staff_users: [], staff_sessions: [], staff_backup_codes: [], staff_invites: [], admin_audit: [],
  };
});
afterAll(() => {
  for (const [k, v] of [["USAM_ADMIN_TOKEN", original.token], ["USAM_AUDIT_HMAC_KEY", original.key]] as const) {
    if (v === undefined) delete ENV[k];
    else ENV[k] = v;
  }
});

describe("S-01 denied API", () => {
  it("S-01: the explicit deny table matches lib/api/staff-permissions.ts", () => {
    for (const role of Object.keys(DENIED)) {
      for (const r of READS) expect(!roleHas(role, ROUTE_PERMISSIONS[r.key]), `${role} ${r.name}`).toBe(DENIED[role].includes(r.name));
    }
  });

  for (const role of Object.keys(DENIED)) {
    for (const r of READS.filter((x) => DENIED[role].includes(x.name))) {
      it(`S-01: ${role} GET ${r.name} -> 403 with only an error body, never 200 with empty data`, async () => {
        const { cookie } = await login(role);
        const res = await r.handler(req(r.path, { cookie }));
        expect(await errorOf(res.clone())).toBe("forbidden");
        await expectRefusal(res, 403);
      });
    }
    for (const name of CONTROLS) {
      it(`S-01: ${role} GET ${name} is allowed (control, so the refusals above mean something)`, async () => {
        const { cookie } = await login(role);
        const r = READS.find((x) => x.name === name)!;
        expect((await r.handler(req(r.path, { cookie }))).status).toBe(200);
      });
    }
  }
});

// Writes: a Lead Inbox Agent lacks each of these permissions (checked below against roleHas).
type Write = { name: string; key: keyof typeof ROUTE_PERMISSIONS; path: string; method: string; handler: Handler };
const WRITES: Write[] = [
  { name: "privacy PATCH", key: "PATCH /api/v1/admin/privacy-requests", path: "/api/v1/admin/privacy-requests", method: "PATCH", handler: privacyRoute.PATCH },
  { name: "outbox process", key: "POST /api/v1/admin/outbox/process", path: "/api/v1/admin/outbox/process", method: "POST", handler: outboxProcessRoute.POST },
  { name: "outbox retry", key: "POST /api/v1/admin/outbox/retry", path: "/api/v1/admin/outbox/retry", method: "POST", handler: outboxRetryRoute.POST },
  { name: "faq save", key: "PUT /api/v1/admin/content/faq", path: "/api/v1/admin/content/faq", method: "PUT", handler: faqContentRoute.PUT },
  { name: "faq discard", key: "DELETE /api/v1/admin/content/faq", path: "/api/v1/admin/content/faq", method: "DELETE", handler: faqContentRoute.DELETE },
  { name: "faq publish", key: "POST /api/v1/admin/content/faq", path: "/api/v1/admin/content/faq", method: "POST", handler: faqContentRoute.POST },
  { name: "plans save", key: "PUT /api/v1/admin/pricing", path: "/api/v1/admin/pricing", method: "PUT", handler: pricingRoute.PUT },
  { name: "plans discard", key: "DELETE /api/v1/admin/pricing", path: "/api/v1/admin/pricing", method: "DELETE", handler: pricingRoute.DELETE },
  { name: "plans publish", key: "POST /api/v1/admin/pricing", path: "/api/v1/admin/pricing", method: "POST", handler: pricingRoute.POST },
  { name: "exchange rate change", key: "POST /api/v1/admin/fx", path: "/api/v1/admin/fx", method: "POST", handler: fxRoute.POST },
  { name: "page text save", key: "PUT /api/v1/admin/content/entry", path: "/api/v1/admin/content/entry", method: "PUT", handler: entryContentRoute.PUT },
  { name: "page text discard", key: "DELETE /api/v1/admin/content/entry", path: "/api/v1/admin/content/entry", method: "DELETE", handler: entryContentRoute.DELETE },
  { name: "page text publish", key: "POST /api/v1/admin/content/entry", path: "/api/v1/admin/content/entry", method: "POST", handler: entryContentRoute.POST },
  { name: "flags change", key: "PATCH /api/v1/admin/flags", path: "/api/v1/admin/flags", method: "PATCH", handler: flagsRoute.PATCH },
  { name: "policy draft save", key: "PUT /api/v1/admin/policies/draft", path: "/api/v1/admin/policies/draft", method: "PUT", handler: policyDraftRoute.PUT },
  { name: "policy draft discard", key: "DELETE /api/v1/admin/policies/draft", path: "/api/v1/admin/policies/draft", method: "DELETE", handler: policyDraftRoute.DELETE },
  { name: "policies publish", key: "POST /api/v1/admin/policies", path: "/api/v1/admin/policies", method: "POST", handler: policiesRoute.POST },
  { name: "staff PATCH", key: "PATCH /api/v1/admin/staff", path: "/api/v1/admin/staff", method: "PATCH", handler: staffRoute.PATCH },
  { name: "staff invite", key: "POST /api/v1/admin/staff/invite", path: "/api/v1/admin/staff/invite", method: "POST", handler: staffInviteRoute.POST },
  { name: "staff invite reissue", key: "POST /api/v1/admin/staff/invite/reissue", path: "/api/v1/admin/staff/invite/reissue", method: "POST", handler: staffReissueRoute.POST },
  { name: "staff reset", key: "POST /api/v1/admin/staff/reset", path: "/api/v1/admin/staff/reset", method: "POST", handler: staffResetRoute.POST },
];
// Writes a Lead Inbox Agent may do (its own job), covered by S-11 instead.
// Writes the Lead Inbox agent IS allowed (status change, ADM-06 assignment); covered in their own tests.
const AGENT_WRITES = ["PATCH /api/v1/admin/leads", "PATCH /api/v1/admin/leads/assign", "POST /api/v1/admin/leads/notes"];

describe("S-01 coverage and denied writes", () => {
  it("S-01: every admin route in ROUTE_PERMISSIONS is covered by a read, a write or the agent-write list", () => {
    const covered = new Set<string>([...READS.map((r) => r.key), ...WRITES.map((w) => w.key), ...AGENT_WRITES]);
    const missing = Object.keys(ROUTE_PERMISSIONS).filter((k) => !covered.has(k));
    expect(missing, "add a test for each new admin route").toEqual([]);
  });

  for (const w of WRITES) {
    it(`S-01: lead_inbox_agent ${w.name} -> 403 forbidden, nothing written`, async () => {
      expect(roleHas("lead_inbox_agent", ROUTE_PERMISSIONS[w.key])).toBe(false);
      const { cookie } = await login("lead_inbox_agent");
      const res = await w.handler(req(w.path, { method: w.method, cookie, body: {} }));
      expect(await errorOf(res.clone())).toBe("forbidden");
      await expectRefusal(res, 403);
    });
  }
});

describe("S-02 unauthenticated", () => {
  for (const r of READS) {
    it(`S-02: ${r.name}: no credentials -> 401 with a token configured, 403 with none; unknown cookie -> 401`, async () => {
      ENV.USAM_ADMIN_TOKEN = TOKEN;
      await expectRefusal(await r.handler(req(r.path)), 401);
      await expectRefusal(await r.handler(req(r.path, { token: "wrong" })), 401);
      await expectRefusal(await r.handler(req(r.path, { cookie: "u".repeat(40) })), 401);
      delete ENV.USAM_ADMIN_TOKEN;
      await expectRefusal(await r.handler(req(r.path)), 403);
    });
  }
});

describe("S-04 self-escalation", () => {
  // One test per role, so each runs on its own fresh store (beforeEach) with only itself in it.
  it.each(["admin", "lead_inbox_agent"])("S-04: a %s gets 403 when trying to become Super Admin; the role does not change", async (role) => {
    const { id, cookie } = await login(role);
    const res = await staffRoute.PATCH(req("/api/v1/admin/staff", { method: "PATCH", cookie, body: { id, action: "set_role", role: "super_admin", reason: "acceptance check" } }));
    await expectRefusal(res, 403);
    expect(roleOf(id)).toBe(role);
  });

  it("S-04: an Admin cannot invite a new Super Admin (403, nothing stored)", async () => {
    const { cookie } = await login("admin");
    const res = await staffInviteRoute.POST(req("/api/v1/admin/staff/invite", { method: "POST", cookie, body: { email: "new.owner@example.test", displayName: "New Owner", role: "super_admin", reason: "acceptance check" } }));
    await expectRefusal(res, 403);
    expect(store.tables.staff_users).toHaveLength(1);
  });
});

describe("S-06 export refusal", () => {
  const get = (o: { cookie?: string; token?: string; reason?: string | null } = {}) => exportRoute.GET(req("/api/v1/admin/leads/export", o));

  it("S-06: without leads:export (Lead Inbox Agent) -> 403, no file, no export entry", async () => {
    const { cookie } = await login("lead_inbox_agent");
    const res = await get({ cookie });
    expect(res.headers.get("content-type")).not.toContain("text/csv");
    await expectRefusal(res, 403);
    expect(exportAudit()).toHaveLength(0);
  });

  it("S-06: without a fresh MFA code -> 403 step_up_required, no file", async () => {
    const { cookie } = await login("admin", { stepUp: false });
    const res = await get({ cookie });
    expect(await errorOf(res.clone())).toBe("step_up_required");
    await expectRefusal(res, 403);
    expect(exportAudit()).toHaveLength(0);
  });

  it("S-06: a missing or too short reason -> 422, no file, no entry", async () => {
    const { cookie } = await login("admin");
    for (const reason of [null, "abcd"]) {
      const res = await get({ cookie, reason });
      expect(res.headers.get("content-type")).not.toContain("text/csv");
      await expectRefusal(res, 422);
    }
    expect(exportAudit()).toHaveLength(0);
  });

  it("S-06: no audit key -> 503 and no file (no entry, no export)", async () => {
    const { cookie } = await login("admin");
    delete ENV.USAM_AUDIT_HMAC_KEY;
    await expectRefusal(await get({ cookie }), 503);
  });

  it("S-06: the 11th export in an hour is 429 rate_limited with no data; 10 were delivered and audited", async () => {
    const { cookie } = await login("admin");
    for (let i = 0; i < 10; i++) expect((await get({ cookie })).status).toBe(200);
    const res = await get({ cookie });
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await errorOf(res.clone())).toBe("rate_limited");
    await expectRefusal(res, 429);
    expect(exportAudit()).toHaveLength(10);
  });
});

describe("S-07 / S-08 an error is never shown as zero", () => {
  const failing = (table: string) => {
    const tables = store.tables;
    store.tables = new Proxy(tables, {
      get: (o, k) => {
        if (k === table) throw new Error("D1 down");
        return (o as Record<string, unknown>)[k as string];
      },
    }) as typeof store.tables;
    return () => { store.tables = tables; };
  };

  it("S-07: readOverview marks an unreadable count as an error card without a value", async () => {
    const restore = failing("outbox_events");
    const { cards } = await readOverview({ type: "break_glass" });
    restore();
    const outbox = cards.find((c) => c.id === "failed_outbox")!;
    expect(outbox).toEqual({ id: "failed_outbox", ok: false, error: "unavailable" });
    expect(outbox).not.toHaveProperty("value");
    expect(cards.find((c) => c.id === "new_leads")).toMatchObject({ ok: true, value: 1 });
  });

  it.each([["enquiries", "new_leads"], ["admin_audit", "last_audit"]] as const)("S-07: an unreadable %s table makes the %s card an error card, and only that card", async (table, id) => {
    const restore = failing(table);
    const { cards } = await readOverview({ type: "break_glass" });
    restore();
    expect(cards.find((c) => c.id === id)).toEqual({ id, ok: false, error: "unavailable" });
    for (const c of cards.filter((c) => c.id !== id)) expect(c.ok, c.id).toBe(true);
  });

  it("S-07: the overview route answers 200 with that card as an error, and no card says 0 for it", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    const restore = failing("privacy_requests");
    const res = await overviewRoute.GET(req("/api/v1/admin/overview", { token: TOKEN }));
    restore();
    expect(res.status).toBe(200);
    const cards = ((await res.json()) as { data: { cards: Record<string, unknown>[] } }).data.cards;
    expect(cards.find((c) => c.id === "open_privacy_requests")).toEqual({ id: "open_privacy_requests", ok: false, error: "unavailable" });
  });

  const list = (o: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(ListStatus, {
      t: adminCopy.en, locale: "en", busy: false, failed: false, rows: 0,
      loading: "LOADING-TEXT", failedText: "FAILED-TEXT", empty: "EMPTY-TEXT", count: "COUNT-TEXT", onRetry: () => {}, ...o,
    } as never));

  it("S-08: a failed load with no rows is an error with Retry, not the empty text or a count", () => {
    const html = list({ failed: true, rows: 0 });
    expect(html).toContain('data-state="error"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("FAILED-TEXT");
    expect(html).toContain(adminCopy.en.states.retry);
    expect(html).not.toContain("EMPTY-TEXT");
    expect(html).not.toContain("COUNT-TEXT");
    expect(html).not.toContain('data-state="empty"');
  });

  it("S-08: control: a load that worked with no rows is the empty state; a failed refresh keeps old rows as stale", () => {
    expect(list({ failed: false, rows: 0 })).toContain("EMPTY-TEXT");
    const stale = list({ failed: true, rows: 2, updatedAt: "2026-12-04T10:00:00Z" });
    expect(stale).toContain('data-state="stale"');
    expect(stale).not.toContain("EMPTY-TEXT");
    expect(list({ busy: true })).toContain("LOADING-TEXT");
  });

  it("S-08: the overview card for an unreadable count shows words, not a number, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const o = adminCopy[locale].overview;
      expect(o.unavailable).toBeTruthy();
      expect(o.unavailable).not.toMatch(/^[\d\u0660-\u0669\s]+$/);
      expect(o.failed).toBeTruthy();
    }
  });

  it("S-08: a 200 overview with one unreadable card renders that card as an error in words, never 0", async () => {
    const { OverviewCards } = await import("@/components/admin/admin-overview");
    for (const locale of ["en", "ar"] as const) {
      const o = adminCopy[locale].overview;
      const out = renderToStaticMarkup(createElement(OverviewCards, {
        t: adminCopy[locale], locale,
        cards: [{ id: "new_leads", ok: true, value: 3 }, { id: "failed_outbox", ok: false, error: "unavailable" }],
      }));
      const bad = out.match(/<li class="admin-card is-error" data-card="failed_outbox">.*?<\/li>/)?.[0] ?? "";
      expect(bad).toContain(`<p class="admin-card-value" dir="auto">${o.unavailable}</p>`);
      expect(bad).not.toMatch(/>\s*[0\u0660]\s*</);
      expect(out).toMatch(/<li class="admin-card" data-card="new_leads">.*>3<\/p>/);
    }
  });
});

describe("S-09 denied tries are audited", () => {
  it("S-09: a refused read writes one denied row for the actor, with no personal data", async () => {
    const { id, cookie } = await login("lead_inbox_agent");
    await expectRefusal(await auditRoute.GET(req("/api/v1/admin/audit", { cookie })), 403);
    const rows = audit().filter((a) => a.result === "denied");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ action: "audit:view", actorId: id, role: "lead_inbox_agent" });
    expect(JSON.stringify(rows[0])).not.toContain("acceptance.private");
  });
});

describe("S-10 ended sessions", () => {
  it("S-10: a disabled account loses its session (401)", async () => {
    const { id, cookie } = await login("admin");
    expect((await leadsRoute.GET(req("/api/v1/admin/leads", { cookie }))).status).toBe(200);
    (store.tables.staff_users.find((u) => u.id === id) as { disabledAt: string | null }).disabledAt = iso();
    await expectRefusal(await leadsRoute.GET(req("/api/v1/admin/leads", { cookie })), 401);
  });

  it("S-10: a session idle for 31 minutes is refused (401)", async () => {
    const { cookie } = await login("admin");
    (store.tables.staff_sessions[0] as { lastSeenAt: string }).lastSeenAt = new Date(Date.now() - 31 * 60_000).toISOString();
    await expectRefusal(await leadsRoute.GET(req("/api/v1/admin/leads", { cookie })), 401);
  });
});

describe("S-11 CSRF origin", () => {
  it("S-11: a session write with no Origin or a foreign Origin is 403; the same Origin passes the gate", async () => {
    const { cookie } = await login("lead_inbox_agent");
    const body = { reference: "USAM-NONE00", status: "triaged" };
    for (const origin of [null, "https://evil.example"]) {
      await expectRefusal(await leadsRoute.PATCH(req("/api/v1/admin/leads", { method: "PATCH", cookie, body, origin })), 403);
    }
    const ok = await leadsRoute.PATCH(req("/api/v1/admin/leads", { method: "PATCH", cookie, body }));
    // The gate passed: the request reached the handler, which answers 404 for an unknown reference.
    expect(ok.status).toBe(404);
  });
});

describe("S-12 step-up / S-13 reason", () => {
  it("S-12: a Super Admin without a fresh MFA code gets step_up_required and the target role is unchanged", async () => {
    const target = await login("admin");
    const { cookie } = await login("super_admin", { stepUp: false });
    const res = await staffRoute.PATCH(req("/api/v1/admin/staff", { method: "PATCH", cookie, body: { id: target.id, action: "set_role", role: "lead_inbox_agent", reason: "acceptance check" } }));
    expect(await errorOf(res.clone())).toBe("step_up_required");
    await expectRefusal(res, 403);
    expect(roleOf(target.id)).toBe("admin");
    expect(audit().filter((a) => a.result === "success")).toHaveLength(0);
  });

  it("S-13: a missing or too short reason, or a missing role, is 422 and the target role is unchanged", async () => {
    const target = await login("admin");
    const { cookie } = await login("super_admin");
    for (const body of [
      { id: target.id, action: "set_role", role: "lead_inbox_agent" },
      { id: target.id, action: "set_role", role: "lead_inbox_agent", reason: "abc" },
      { id: target.id, action: "set_role", reason: "acceptance check" },
      { id: target.id, action: "disable" },
    ]) {
      await expectRefusal(await staffRoute.PATCH(req("/api/v1/admin/staff", { method: "PATCH", cookie, body })), 422);
    }
    expect(roleOf(target.id)).toBe("admin");
    expect((store.tables.staff_users.find((u) => u.id === target.id) as { disabledAt: unknown }).disabledAt).toBeNull();
  });
});

describe("S-14 MFA required", () => {
  it("S-14: an Admin without MFA set up gets 403, and a half-signed-in session is refused", async () => {
    const noMfa = await login("admin", { mfa: false });
    await expectRefusal(await leadsRoute.GET(req("/api/v1/admin/leads", { cookie: noMfa.cookie })), 403);
    const pending = await login("admin", { stage: "mfa_pending" });
    await expectRefusal(await leadsRoute.GET(req("/api/v1/admin/leads", { cookie: pending.cookie })), 401);
    const enrol = await login("admin", { stage: "enrol_only" });
    await expectRefusal(await leadsRoute.GET(req("/api/v1/admin/leads", { cookie: enrol.cookie })), 403);
  });
});
