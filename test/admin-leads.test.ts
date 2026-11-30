// LND-ADM-03 (O19-L09) Leads screen, read part: validated filters, status
// filter on real rows, no-store, copy covers every schema status and kind,
// waiting time from D1 UTC timestamps.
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

import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import { ENQUIRY_KINDS, LEAD_STATUSES } from "@/db/schema";
import { adminCopy } from "@/lib/admin/copy";
import { parseUtc, waited } from "@/components/admin/admin-leads";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "l".repeat(48); // test-only value
let ip = 0;
const get = (q: string) =>
  leadsRoute.GET(new Request(`https://x.test/api/v1/admin/leads${q}`, { headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.92.0.${++ip}` } }));

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  const lead = (id: number, status: string, kind: string) => ({ id, reference: `USAM-00000${id}`, createdAt: "2026-11-30 10:00:00", kind, status, name: `N${id}`, email: `p${id}@example.org`, message: "m", locale: "en", marketingOptIn: false });
  store.tables = { ...store.tables, admin_audit: [], enquiries: [lead(1, "received", "general"), lead(2, "triaged", "enterprise"), lead(3, "received", "enterprise")] };
});

describe("admin leads list (LND-ADM-03)", () => {
  it("filters by status and by type on real rows", async () => {
    const r = await get("?status=received");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const refs = ((await r.json()) as { data: { leads: { reference: string }[] } }).data.leads.map((l) => l.reference).sort();
    expect(refs).toEqual(["USAM-000001", "USAM-000003"]);
    const both = (await (await get("?status=received&kind=enterprise")).json()) as { data: { leads: { reference: string }[] } };
    expect(both.data.leads.map((l) => l.reference)).toEqual(["USAM-000003"]);
  });

  it("the older-page cursor keeps the status filter, and the last page is never empty", async () => {
    const lead = (id: number, status: string) => ({ id, reference: `USAM-1${String(id).padStart(5, "0")}`, createdAt: "2026-11-30 10:00:00", kind: "general", status, name: "N", email: `q${id}@example.org`, message: "m", locale: "en", marketingOptIn: false });
    // Newest first in the real DB; the fake keeps insertion order, so insert newest first.
    store.tables.enquiries = [lead(9, "received"), lead(8, "closed"), lead(7, "received"), lead(6, "received"), lead(5, "closed"), lead(4, "received")];
    type Body = { data: { leads: { id: number; status: string }[] }; meta: { nextCursor?: string } };
    const p1 = (await (await get("?status=received&limit=2")).json()) as Body;
    expect(p1.data.leads.map((l) => l.id)).toEqual([9, 7]);
    expect(p1.meta.nextCursor).toBe("7");
    const p2 = (await (await get(`?status=received&limit=2&beforeId=${p1.meta.nextCursor}`)).json()) as Body;
    expect(p2.data.leads.map((l) => l.id)).toEqual([6, 4]);
    expect(p2.data.leads.every((l) => l.status === "received")).toBe(true);
    expect(p2.meta.nextCursor, "exactly limit rows were left: no empty extra page").toBeUndefined();
  });

  it("the list answer holds only the fields the screen shows (no phone, role, country, user id ...)", async () => {
    store.tables.enquiries = [{ id: 1, reference: "USAM-000001", createdAt: "2026-11-30 10:00:00", kind: "government", status: "received", name: "N", email: "n@example.org", organization: "Ministry", message: "m", locale: "en", marketingOptIn: false, phone: "+20 100 000 0000", role: "Head", country: "Egypt", beneficiaries: "Students", userId: "u_1", budgetRange: "50k", enquiryType: "youth-program", details: "{}" }];
    const body = (await (await get("")).json()) as { data: { leads: Record<string, unknown>[] } };
    expect(body.data.leads).toHaveLength(1);
    expect(Object.keys(body.data.leads[0]).sort()).toEqual(["createdAt", "email", "id", "kind", "message", "name", "organization", "reference", "status"]);
    const text = JSON.stringify(body);
    for (const secret of ["+20 100 000 0000", "Head", "Egypt", "Students", "u_1", "50k", "youth-program"]) expect(text).not.toContain(secret);
  });

  it("an unknown status or type is a 422 validation error, never an empty inbox", async () => {
    expect((await get("?status=recieved")).status).toBe(422);
    expect((await get("?kind=vip")).status).toBe(422);
  });

  it("copy has a label for every schema status and type, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      expect(Object.keys(adminCopy[locale].leads.statuses)).toEqual([...LEAD_STATUSES]);
      expect(Object.keys(adminCopy[locale].leads.kinds)).toEqual([...ENQUIRY_KINDS]);
    }
    for (const v of [...Object.values(adminCopy.ar.leads.statuses), ...Object.values(adminCopy.ar.leads.kinds)]) expect(v).toMatch(/[\u0600-\u06ff]/);
  });

  it("waiting time reads D1 UTC timestamps without a zone as UTC", () => {
    expect(parseUtc("2026-11-30 10:00:00").toISOString()).toBe("2026-11-30T10:00:00.000Z");
    expect(parseUtc("2026-11-30T10:00:00.000Z").toISOString()).toBe("2026-11-30T10:00:00.000Z");
    expect(waited("2026-11-28 09:00:00", Date.parse("2026-11-30T12:30:00Z"))).toEqual({ days: 2, hours: 3 });
    expect(waited("not a date", Date.now())).toBeNull();
  });
});
