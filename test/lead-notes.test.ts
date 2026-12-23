// P6.6 / P1.3: internal lead notes with @mentions (migration 0016), one lead by id, and the detail address.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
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
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray, ...vals: unknown[]) => ({ _sql: strings.join(""), vals, as() { return this; } }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as notesRoute from "@/app/api/v1/admin/leads/notes/route";
import * as leadsRoute from "@/app/api/v1/admin/leads/route";
import { findMentions } from "@/lib/api/lead-notes";
import { leadIdFromPathname, sectionFromPathname } from "@/lib/admin/nav";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "n".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.94.0.${(++ip % 250) + 1}`, "Content-Type": "application/json", origin: "https://x.test" });
const iso = () => new Date().toISOString();

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = {
    ...store.tables, admin_audit: [], lead_notes: [],
    enquiries: [
      { id: 41, reference: "USAM-AAA111", name: "Sara", email: "sara@example.test", kind: "general", status: "received", message: "Hi", createdAt: iso(), organization: null, assignedStaffId: null },
      { id: 42, reference: "USAM-BBB222", name: "Omar", email: "omar@example.test", kind: "enterprise", status: "triaged", message: "Hello", createdAt: iso(), organization: "Org", assignedStaffId: 7 },
    ],
    staff_users: [
      { id: 7, email: "amal@example.test", displayName: "Amal Ali", role: "admin", passwordHash: "x", createdAt: iso(), disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: null },
      { id: 8, email: "amal2@example.test", displayName: "Amal", role: "admin", passwordHash: "x", createdAt: iso(), disabledAt: null, failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: null },
      { id: 9, email: "gone@example.test", displayName: "Gone", role: "admin", passwordHash: "x", createdAt: iso(), disabledAt: iso(), failedCount: 0, lockedUntil: null, mfaSecretEnc: null, mfaLastStep: 0, mfaEnabledAt: null },
    ],
  };
});

const post = (body: unknown) => notesRoute.POST(new Request("https://x.test/api/v1/admin/leads/notes", { method: "POST", headers: headers(), body: JSON.stringify(body) }));
const list = async (leadId: number) => ((await (await notesRoute.GET(new Request(`https://x.test/api/v1/admin/leads/notes?leadId=${leadId}`, { headers: headers() }))).json()) as { data: { notes: Array<{ body: string; author: string | null; mentions: { id: number; name: string }[] }> } }).data.notes;

describe("mentions", () => {
  it("matches the longest active name, not a part of a word", () => {
    const staff = [{ id: 7, displayName: "Amal Ali" }, { id: 8, displayName: "Amal" }];
    expect(findMentions("please check @Amal Ali", staff)).toEqual([7]);
    expect(findMentions("@amal and @Amal Ali", staff)).toEqual([7, 8]);
    expect(findMentions("@Amalia is not Amal", staff)).toEqual([]);
    expect(findMentions("no mention", staff)).toEqual([]);
  });
});

describe("lead notes (P6.6)", () => {
  it("adds a note, stores active mentions only, and lists it newest first; the audit row has no text", async () => {
    expect((await post({ leadId: 42, body: "Called @Amal Ali, also @Gone" })).status).toBe(200);
    expect((await post({ leadId: 42, body: "Second note" })).status).toBe(200);
    const notes = await list(42);
    expect(notes.map((n) => n.body)).toEqual(["Second note", "Called @Amal Ali, also @Gone"]);
    expect(notes[1].mentions).toEqual([{ id: 7, name: "Amal Ali" }]);
    const row = store.tables.admin_audit.find((a) => a.targetType === "lead_note");
    expect(row?.targetId).toBe("USAM-BBB222");
    expect(JSON.stringify(store.tables.admin_audit)).not.toContain("Called");
    expect(await list(41)).toEqual([]);
  });
  it("refuses an empty note, markup, an unknown lead", async () => {
    expect((await post({ leadId: 42, body: "  " })).status).toBe(422);
    expect((await post({ leadId: 42, body: "<b>x</b>" })).status).toBe(422);
    expect((await post({ leadId: 999, body: "hello" })).status).toBe(404);
    expect(store.tables.lead_notes).toHaveLength(0);
  });
  it("GET /api/v1/admin/leads?id= gives that one lead", async () => {
    const r = await leadsRoute.GET(new Request("https://x.test/api/v1/admin/leads?id=41&limit=1", { headers: headers() }));
    const j = (await r.json()) as { data: { leads: Array<{ reference: string }> } };
    expect(j.data.leads.map((l) => l.reference)).toEqual(["USAM-AAA111"]);
    expect((await leadsRoute.GET(new Request("https://x.test/api/v1/admin/leads?id=abc", { headers: headers() }))).status).toBe(422);
  });
  it("the detail address is /admin/leads/<number> only", () => {
    expect(leadIdFromPathname("/admin/leads/42")).toBe(42);
    expect(leadIdFromPathname("/admin/leads/42/")).toBe(42);
    expect(leadIdFromPathname("/admin/leads/0")).toBeNull();
    expect(leadIdFromPathname("/admin/leads/sara@example.test")).toBeNull();
    expect(sectionFromPathname("/admin/leads/42")).toBe("leads");
    expect(sectionFromPathname("/admin/staff/42")).toBeNull();
  });
  it("migration 0016 only adds a table, and its down file says how to keep the notes first", () => {
    const up = readFileSync("drizzle/0016_lead_notes.sql", "utf8");
    expect(up).toContain("CREATE TABLE `lead_notes`");
    expect(up).not.toMatch(/DROP|DELETE|UPDATE|ALTER/);
    const down = readFileSync("drizzle/down/0016_lead_notes.down.sql", "utf8");
    expect(down).toContain("lead_notes-backup.csv");
    expect(down).toContain("DROP TABLE IF EXISTS `lead_notes`");
  });
});
