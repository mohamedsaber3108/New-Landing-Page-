// O19-L10 Privacy requests and Consent records screens, read part: validated
// status filter, only the shown fields, older-page cursor that is never
// empty, no-store, and copy for every schema status, type and event.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  count: () => ({ kind: "count" }),
  ne: (col: unknown, value: unknown) => ({ kind: "ne", col, value }),
  lt: (col: unknown, value: unknown) => ({ kind: "lt", col, value }),
  lte: (col: unknown, value: unknown) => ({ kind: "lte", col, value }),
  gte: (col: unknown, value: unknown) => ({ kind: "gte", col, value }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as privacyRoute from "@/app/api/v1/admin/privacy-requests/route";
import * as consentRoute from "@/app/api/v1/admin/consent/route";
import { PRIVACY_REQUEST_STATUSES, PRIVACY_REQUEST_TYPES } from "@/db/schema";
import { STAFF_PRIVACY_LIST_FIELDS } from "@/lib/api/privacy-requests";
import { adminCopy } from "@/lib/admin/copy";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "p".repeat(48); // test-only value
let ip = 0;
const get = (q: string) =>
  privacyRoute.GET(new Request(`https://x.test/api/v1/admin/privacy-requests${q}`, { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.93.0.${++ip}` } }));

const row = (id: number, status: string, extra: Record<string, unknown> = {}) => ({
  id, reference: `PRQ-00000${id}`, createdAt: "2026-12-01 10:00:00", requestType: "access", status, identityVerified: false,
  name: `N${id}`, email: `p${id}@example.org`, relatedReference: null, locale: "en", message: "m", ...extra,
});

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], privacy_requests: [row(3, "received"), row(2, "in_review"), row(1, "received")] };
});

type Body = { data: { requests: Record<string, unknown>[] }; meta: { nextCursor?: string } };

describe("admin privacy requests list (O19-L10)", () => {
  it("filters by status on real rows and is never cached", async () => {
    const r = await get("?status=received");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const refs = ((await r.json()) as Body).data.requests.map((x) => x.reference).sort();
    expect(refs).toEqual(["PRQ-000001", "PRQ-000003"]);
  });

  it("an unknown status is a 422, never an empty queue", async () => {
    expect((await get("?status=recieved")).status).toBe(422);
    for (const bad of ["abc", "5abc", "-3", "1.5", ""]) {
      if (bad === "") continue;
      expect((await get(`?beforeId=${bad}`)).status, bad).toBe(422);
    }
  });

  it("returns only the shown fields (no user id, staff note or assignee)", async () => {
    store.tables.privacy_requests = [row(1, "received", { userId: "u_9", staffNote: "internal note", assignedTo: "agent@x", updatedAt: "2026-12-01 11:00:00" })];
    const body = (await (await get("")).json()) as Body;
    expect(Object.keys(body.data.requests[0]).sort()).toEqual([...STAFF_PRIVACY_LIST_FIELDS].sort());
    const text = JSON.stringify(body);
    for (const secret of ["u_9", "internal note", "agent@x"]) expect(text).not.toContain(secret);
  });

  it("the older-page cursor keeps the filter, and the last page is never empty", async () => {
    store.tables.privacy_requests = [row(9, "received"), row(8, "completed"), row(7, "received"), row(6, "received"), row(5, "rejected"), row(4, "received")];
    const p1 = (await (await get("?status=received&limit=2")).json()) as Body;
    expect(p1.data.requests.map((x) => x.id)).toEqual([9, 7]);
    expect(p1.meta.nextCursor).toBe("7");
    const p2 = (await (await get(`?status=received&limit=2&beforeId=${p1.meta.nextCursor}`)).json()) as Body;
    expect(p2.data.requests.map((x) => x.id)).toEqual([6, 4]);
    expect(p2.meta.nextCursor).toBeUndefined();
  });

  it("copy has a label for every schema status, type and consent event, in both languages", () => {
    const EVENTS = ["terms_acceptance", "privacy_acknowledgement", "privacy_notice_presented", "marketing_consent", "cookie_choice"];
    for (const locale of ["en", "ar"] as const) {
      const c = adminCopy[locale];
      expect(Object.keys(c.privacy.statuses)).toEqual([...PRIVACY_REQUEST_STATUSES]);
      expect(Object.keys(c.privacy.types)).toEqual([...PRIVACY_REQUEST_TYPES]);
      expect(Object.keys(c.consent.events).sort()).toEqual([...EVENTS].sort());
      expect(Object.keys(c.consent.statuses).sort()).toEqual(["denied", "granted", "withdrawn"]);
    }
    const ar = adminCopy.ar;
    for (const v of [...Object.values(ar.privacy.statuses), ...Object.values(ar.privacy.types), ...Object.values(ar.consent.events), ar.privacy.heading, ar.consent.heading]) {
      expect(v).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it("consent summary: counts only, no names or actors, never cached", async () => {
    store.tables.consent_events = [
      { id: 1, eventType: "marketing_consent", purpose: "marketing_updates", status: "granted", policyType: null, policyVersion: null, actor: "anon:abc", subjectRef: "USAM-000001", locale: "en", detail: null },
      { id: 2, eventType: "cookie_choice", purpose: "site_cookies", status: "denied", policyType: "cookies", policyVersion: "2026-11", actor: "anon:def", subjectRef: null, locale: "ar", detail: null },
    ];
    const r = await consentRoute.GET(new Request("https://x.test/api/v1/admin/consent", { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.93.1.${++ip}` } }));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const body = (await r.json()) as { data: { byType: { eventType: string; status: string; count: number }[] } };
    expect(body.data.byType.map((x) => [x.eventType, x.status, x.count]).sort()).toEqual([["cookie_choice", "denied", 1], ["marketing_consent", "granted", 1]]);
    const text = JSON.stringify(body);
    for (const secret of ["anon:abc", "anon:def", "USAM-000001"]) expect(text).not.toContain(secret);
    expect(text).toContain("byType");
    expect(text).toContain("byVersion");
  });
});
