// L-A0: every admin route handler under app/api/v1/admin, against every token
// case, plus a folder scan so a new admin route without authorizeAdmin fails.
//
// Cases per handler:
//   no token, USAM_ADMIN_TOKEN unset  -> 403 (fail closed)
//   no token, token set               -> 401
//   wrong token                       -> 401
//   right token                       -> 2xx
//   denied responses carry only { error: { code, message, retryable, requestId } }
//   and never the seeded personal data.
// Each request has its own X-Real-IP, so the PR #7 rate limiter never interferes.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import pricingSeed from "@/data/pricing-seed.json";
import { fromSeed } from "@/lib/pricing/schema";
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
import * as staffReissueRoute from "@/app/api/v1/admin/staff/invite/reissue/route";
import * as staffResetRoute from "@/app/api/v1/admin/staff/reset/route";
import * as consentRoute from "@/app/api/v1/admin/consent/route";
import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import * as leadsExportRoute from "@/app/api/v1/admin/leads/export/route";
import * as leadsAssignRoute from "@/app/api/v1/admin/leads/assign/route";
import * as leadNotesRoute from "@/app/api/v1/admin/leads/notes/route";
import * as outboxRoute from "@/app/api/v1/admin/outbox/process/route";
import * as outboxRetryRoute from "@/app/api/v1/admin/outbox/retry/route";
import * as policyDraftRoute from "@/app/api/v1/admin/policies/draft/route";
import * as flagsRoute from "@/app/api/v1/admin/flags/route";
import * as faqContentRoute from "@/app/api/v1/admin/content/faq/route";
import * as feedbackRoute from "@/app/api/v1/admin/feedback/route";
import * as pricingRoute from "@/app/api/v1/admin/pricing/route";
import * as fxRoute from "@/app/api/v1/admin/fx/route";
import * as entryContentRoute from "@/app/api/v1/admin/content/entry/route";
import { siteCopy } from "@/lib/copy";
import { getPolicy, localizedPolicy } from "@/lib/legal/policies";
import * as outboxListRoute from "@/app/api/v1/admin/outbox/route";
import * as policiesRoute from "@/app/api/v1/admin/policies/route";
import * as privacyRoute from "@/app/api/v1/admin/privacy-requests/route";
import { createLead } from "@/lib/api/leads";
import { createPrivacyRequest } from "@/lib/api/privacy-requests";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const original = { token: ENV.USAM_ADMIN_TOKEN, hook: ENV.USAM_LEAD_NOTIFY_WEBHOOK, mail: ENV.USAM_LEAD_NOTIFY_EMAIL };
const TOKEN = "t".repeat(48); // test-only value, not a real secret
const SECRET_EMAIL = "matrix.private@example.org";
const SECRET_NAME = "Matrix Private Person";

let ip = 0;
const nextIp = () => `10.90.${Math.floor(++ip / 250)}.${(ip % 250) + 1}`;

type Handler = (request: Request) => Promise<Response>;
type Case = {
  route: string; // folder under app/api/v1/admin
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  handler: Handler;
  url?: string;
  body?: () => unknown; // built at request time (PATCH needs the seeded reference)
  headers?: Record<string, string>;
};

let prqRef = "";
let leadRef = "";
const CASES: Case[] = [
  { route: "consent", method: "GET", handler: consentRoute.GET },
  { route: "leads", method: "GET", handler: leadsRoute.GET },
  { route: "leads", method: "PATCH", handler: leadsRoute.PATCH, body: () => ({ reference: leadRef, status: "triaged" }) },
  { route: "leads/export", method: "GET", handler: leadsExportRoute.GET, headers: { "x-export-reason": "matrix%20check" } },
  { route: "leads/assign", method: "GET", handler: leadsAssignRoute.GET },
  { route: "leads/assign", method: "PATCH", handler: leadsAssignRoute.PATCH, body: () => ({ reference: leadRef, assigneeId: 7 }) },
  { route: "leads/notes", method: "GET", handler: leadNotesRoute.GET, url: "/api/v1/admin/leads/notes?leadId=1" },
  { route: "leads/notes", method: "POST", handler: leadNotesRoute.POST, body: () => ({ leadId: Number(store.tables.enquiries[0]?.id), body: "matrix note @Matrix Admin" }) },
  { route: "outbox/process", method: "POST", handler: outboxRoute.POST },
  { route: "outbox/retry", method: "POST", handler: outboxRetryRoute.POST, body: () => ({ id: 501 }) },
  { route: "policies/draft", method: "GET", handler: policyDraftRoute.GET, url: "/api/v1/admin/policies/draft?type=terms&locale=en" },
  { route: "content/faq", method: "GET", handler: faqContentRoute.GET, url: "/api/v1/admin/content/faq?locale=en" },
  { route: "content/faq", method: "PUT", handler: faqContentRoute.PUT, body: () => ({ locale: "en", items: siteCopy.en.page.faq.map((f) => ({ title: f.title, body: f.body })), reason: "matrix check" }) },
  { route: "content/faq", method: "DELETE", handler: faqContentRoute.DELETE, body: () => ({ locale: "en", reason: "matrix check" }) },
  { route: "content/faq", method: "POST", handler: faqContentRoute.POST, body: () => ({ locale: "en", action: "reset", reason: "matrix check" }) },
  { route: "feedback", method: "GET", handler: feedbackRoute.GET, url: "/api/v1/admin/feedback" },
  { route: "pricing", method: "GET", handler: pricingRoute.GET },
  { route: "pricing", method: "PUT", handler: pricingRoute.PUT, body: () => ({ content: fromSeed(pricingSeed), revision: 1, reason: "matrix check" }) },
  { route: "pricing", method: "POST", handler: pricingRoute.POST, body: () => ({ action: "publish", revision: 1, reason: "matrix check" }) },
  { route: "pricing", method: "DELETE", handler: pricingRoute.DELETE, body: () => ({ reason: "matrix check" }) },
  { route: "fx", method: "GET", handler: fxRoute.GET },
  { route: "fx", method: "POST", handler: fxRoute.POST, body: () => ({ action: "manual", currency: "SAR", perUsd: 3.75, reason: "matrix check" }) },
  { route: "content/entry", method: "GET", handler: entryContentRoute.GET, url: "/api/v1/admin/content/entry?key=home" },
  { route: "content/entry", method: "PUT", handler: entryContentRoute.PUT, body: () => ({ key: "maintenance", values: { en: { message: "Back soon." }, ar: { message: "نعود قريبًا." } }, reason: "matrix check" }) },
  { route: "content/entry", method: "DELETE", handler: entryContentRoute.DELETE, body: () => ({ key: "maintenance", reason: "matrix check" }) },
  { route: "content/entry", method: "POST", handler: entryContentRoute.POST, body: () => ({ key: "maintenance", action: "reset", reason: "matrix check" }) },
  { route: "flags", method: "GET", handler: flagsRoute.GET },
  { route: "flags", method: "PATCH", handler: flagsRoute.PATCH, body: () => ({ key: "pwa_install", enabled: false, reason: "matrix check" }) },
  {
    route: "policies/draft",
    method: "PUT",
    handler: policyDraftRoute.PUT,
    body: () => {
      const p = localizedPolicy(getPolicy("terms")!, "en");
      return { policyType: "terms", locale: "en", reason: "matrix check", text: { title: p.title, scope: p.scope, appliesTo: p.appliesTo, sections: p.sections.map((s) => ({ id: s.id, heading: s.heading, body: s.body })) } };
    },
  },
  { route: "policies/draft", method: "DELETE", handler: policyDraftRoute.DELETE, body: () => ({ policyType: "terms", locale: "en", reason: "matrix check" }) },
  { route: "outbox", method: "GET", handler: outboxListRoute.GET },
  { route: "policies", method: "GET", handler: policiesRoute.GET, url: "/api/v1/admin/policies?type=terms" },
  {
    route: "policies",
    method: "POST",
    handler: policiesRoute.POST,
    body: () => ({ policyType: "terms", locale: "en", version: `matrix-${ip}`, reason: "matrix check" }),
  },
  { route: "privacy-requests", method: "GET", handler: privacyRoute.GET },
  { route: "audit", method: "GET", handler: auditRoute.GET },
  { route: "overview", method: "GET", handler: overviewRoute.GET },
  { route: "usage", method: "GET", handler: usageRoute.GET, url: "/api/v1/usage" },
  { route: "health", method: "GET", handler: healthRoute.GET },
  { route: "staff", method: "GET", handler: staffRoute.GET },
  { route: "staff", method: "PATCH", handler: staffRoute.PATCH, body: () => ({ id: 7, action: "disable", reason: "matrix check" }) },
  { route: "staff/invite", method: "POST", handler: staffInviteRoute.POST, body: () => ({ email: "matrix-invite@example.test", displayName: "Matrix Invite", role: "lead_inbox_agent", reason: "matrix check" }) },
  { route: "staff/invite/reissue", method: "POST", handler: staffReissueRoute.POST, body: () => ({ id: 8, reason: "matrix check" }) },
  { route: "staff/reset", method: "POST", handler: staffResetRoute.POST, body: () => ({ id: 7, mode: "mfa", reason: "matrix check" }) },
  {
    route: "privacy-requests",
    method: "PATCH",
    handler: privacyRoute.PATCH,
    body: () => ({ reference: prqRef, assignedTo: "staff-a" }),
  },
];

function req(c: Case, token?: string): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Real-IP": nextIp() };
  if (token !== undefined) headers["x-admin-token"] = token;
  Object.assign(headers, c.headers);
  return new Request(`https://x.test${c.url ?? `/api/v1/admin/${c.route}`}`, {
    method: c.method,
    headers,
    body: c.body ? JSON.stringify(c.body()) : undefined,
  });
}

async function expectDeniedBody(res: Response) {
  const text = await res.text();
  expect(text).not.toContain(SECRET_EMAIL);
  expect(text).not.toContain(SECRET_NAME);
  const json = JSON.parse(text) as Record<string, unknown>;
  expect(Object.keys(json)).toEqual(["error"]);
  expect(Object.keys(json.error as object).sort()).toEqual(["code", "message", "requestId", "retryable"]);
}

async function seed() {
  store.tables = { enquiries: [], idempotency_keys: [], outbox_events: [{ id: 501, eventId: "evt-matrix-501", eventType: "lead.created", schemaVersion: 1, aggregateRef: "USAM-MATRIX", payload: "{}", status: "dead_letter", attempts: 5, lastError: "matrix", nextAttemptAt: "2026-12-01T00:00:00.000Z", createdAt: "2026-12-01 00:00:00", deliveredAt: null }], consent_events: [], policy_publications: [], privacy_requests: [], staff_sessions: [],
    // account 8 is invited and not set up yet, for the re-issue case
    staff_invites: [{ id: 1, userId: 8, tokenHash: "a".repeat(64), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(), usedAt: null }],
    // one Admin account for the staff PATCH case (disable needs a real target)
    staff_users: [{ id: 7, email: "matrix-admin@example.test", displayName: "Matrix Admin", role: "admin", passwordHash: "x", createdAt: new Date().toISOString(), disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: null },
      { id: 8, email: "matrix-pending@example.test", displayName: "Matrix Pending", role: "lead_inbox_agent", passwordHash: "x", createdAt: new Date().toISOString(), disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: null }] };
  // A saved draft, for the publish and discard cases.
  store.tables.pricing_catalogue = [{ state: "draft", content: JSON.stringify(fromSeed(pricingSeed)), revision: 1, updatedBy: null, updatedAt: "2026-12-01T00:00:00.000Z" }];
  const lead = await createLead({
    input: { name: SECRET_NAME, email: SECRET_EMAIL, kind: "general", locale: "en", message: "A private enquiry for the matrix test.", marketingOptIn: false },
  });
  if (!lead.ok) throw new Error("seed lead failed");
  leadRef = lead.body.reference;
  const prq = await createPrivacyRequest({ input: { requestType: "access", name: SECRET_NAME, email: SECRET_EMAIL, locale: "en" } });
  if (!prq.ok) throw new Error("seed privacy request failed");
  prqRef = prq.body.reference;
}

beforeEach(async () => {
  resetRateLimits();
  delete ENV.USAM_LEAD_NOTIFY_WEBHOOK; // outbox process stays in its "disabled" 200 path
  delete ENV.USAM_LEAD_NOTIFY_EMAIL;
  ENV.USAM_AUDIT_HMAC_KEY = "m".repeat(40); // L-A2: sensitive POST policies needs the audit log
  await seed();
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  for (const [k, v] of [["USAM_ADMIN_TOKEN", original.token], ["USAM_LEAD_NOTIFY_WEBHOOK", original.hook], ["USAM_LEAD_NOTIFY_EMAIL", original.mail]] as const) {
    if (v === undefined) delete ENV[k];
    else ENV[k] = v;
  }
});

describe.each(CASES)("$method /api/v1/admin/$route", (c) => {
  it("no token and USAM_ADMIN_TOKEN unset -> 403, no data", async () => {
    delete ENV.USAM_ADMIN_TOKEN;
    const res = await c.handler(req(c));
    expect(res.status).toBe(403);
    await expectDeniedBody(res);
  });

  it("no token, USAM_ADMIN_TOKEN set -> 401, no data", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    const res = await c.handler(req(c));
    expect(res.status).toBe(401);
    await expectDeniedBody(res);
  });

  it("wrong token -> 401, no data", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    for (const wrong of ["wrong", TOKEN.slice(0, -1), `${TOKEN}x`, ""]) {
      const res = await c.handler(req(c, wrong));
      expect(res.status, `token "${wrong.slice(0, 6)}…"`).toBe(401);
      await expectDeniedBody(res);
    }
  });

  it("right token -> 2xx", async () => {
    ENV.USAM_ADMIN_TOKEN = TOKEN;
    const res = await c.handler(req(c, TOKEN));
    expect(res.status, await res.clone().text()).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
  });
});

it("right token on GET leads really returns the seeded data (so the 'no data' checks mean something)", async () => {
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  const res = await leadsRoute.GET(req(CASES[1], TOKEN));
  expect(await res.text()).toContain(SECRET_EMAIL);
});

// ---- folder scan: a new admin route must be gated and listed above ----------

const ADMIN_DIR = path.resolve(__dirname, "../app/api/v1/admin");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return /^route\.(ts|tsx|js|mjs)$/.test(name) ? [full] : [];
  });
}

// The staff sign-in routes (L-A1a) are the way IN, so they cannot require an
// existing session or token. They are listed here by name only and are tested
// in test/staff-auth.test.ts. The MFA routes (L-A1b) check the session stage
// themselves and are tested in test/staff-mfa.test.ts. Any other route must
// pass the scan below.
const AUTH_ROUTES = [
  "auth/login",
  "auth/login/mfa",
  "auth/logout",
  "auth/me",
  "auth/mfa/backup-codes",
  "auth/mfa/setup",
  "auth/mfa/step-up",
  "auth/mfa/verify",
  // O19-L14d: the one-time set-up link is a way IN too (token checked by the route; tested in test/admin-staff-invite*.ts).
  "auth/setup",
  // P2.1: a signed-in staff member saves their own admin language (session only; tested in test/staff-language.test.ts).
  "auth/language",
  // P6.8: a signed-in staff member changes their own passphrase (session + current passphrase; tested in test/staff-own-passphrase.test.ts).
  "auth/passphrase",
];

describe("admin folder scan", () => {
  const all = routeFiles(ADMIN_DIR);
  const files = all.filter((f) => !AUTH_ROUTES.includes(path.relative(ADMIN_DIR, path.dirname(f))));

  it("finds the admin route files", () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
  });

  it("the exempt sign-in routes exist and are exactly the listed ones", () => {
    const exempt = all.map((f) => path.relative(ADMIN_DIR, path.dirname(f))).filter((r) => r.startsWith("auth/"));
    expect(exempt.sort()).toEqual([...AUTH_ROUTES].sort());
  });

  it.each(files.map((f) => [path.relative(ADMIN_DIR, path.dirname(f)), f]))(
    "%s: every exported handler calls authorizeAdmin first and is covered by the matrix",
    (route, file) => {
      const src = readFileSync(file, "utf8");
      // Only `export async function METHOD(request...)` is allowed, so it can be checked.
      for (const m of METHODS) {
        expect(src, `${route}: use "export async function ${m}"`).not.toMatch(new RegExp(`export\\s+(const|let|var)\\s+${m}\\b`));
        expect(src, `${route}: re-exported ${m}`).not.toMatch(new RegExp(`export\\s*\\{[^}]*\\b${m}\\b`));
      }
      for (const m of METHODS) {
        expect(src, `${route}: use "export async function ${m}"`).not.toMatch(new RegExp(`export\\s+function\\s+${m}\\b`));
      }
      const chunks = src.split(/(?=export\s+async\s+function\s+)/).filter((c) => /^export\s+async\s+function\s+/.test(c));
      const handlers = chunks
        .map((chunk) => ({ chunk, name: /export\s+async\s+function\s+(\w+)/.exec(chunk)?.[1] ?? "" }))
        .filter((h) => METHODS.includes(h.name));
      expect(handlers.length, `${route}: no handler found`).toBeGreaterThan(0);
      for (const h of handlers) {
        // The gate must come before any other work in the handler body.
        const body = h.chunk.slice(h.chunk.indexOf("{") + 1);
        const firstStatements = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).slice(0, 3).join("\n");
        expect(firstStatements, `${route} ${h.name}: authorizeAdmin must be called first`).toMatch(/authorizeAdmin\(request,/);
        expect(firstStatements, `${route} ${h.name}: denied result must be returned`).toMatch(/if \(denied\) return denied;/);
        expect(
          CASES.some((c) => c.route === route && c.method === h.name),
          `${route} ${h.name}: add it to CASES in this test`,
        ).toBe(true);
      }
    },
  );
});
