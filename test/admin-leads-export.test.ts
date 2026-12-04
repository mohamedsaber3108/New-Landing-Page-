// O19-L09: GET /api/v1/admin/leads/export. 401, 403 (role, step-up), 200 with
// headers and BOM, filters, cap, formula guard, CSV escaping, Arabic, audit.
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
  or: (...parts: unknown[]) => ({ kind: "or", parts }),
  exists: (q: unknown) => ({ kind: "exists", q }),
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray, ...vals: unknown[]) => ({ _sql: strings.join(""), vals, as() { return this; } }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));
// O19-L09b: lets a test make the REQUIRED audit write fail (as a failed insert does).
const auditFault = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/api/audit", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/api/audit")>();
  return {
    ...real,
    appendAudit: (...args: Parameters<typeof real.appendAudit>) =>
      auditFault.on && args[2]?.required ? Promise.reject(new real.AuditUnavailable("write")) : real.appendAudit(...args),
  };
});

import * as exportRoute from "@/app/api/v1/admin/leads/export/route";
import { EXPORT_MAX_ROWS, STAFF_LIST_FIELDS } from "@/lib/api/leads";
import { csvCell } from "@/lib/api/leads-export";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { adminCopy } from "@/lib/admin/copy";
import { retryMinutes } from "@/components/admin/admin-leads";
import { ROUTE_PERMISSIONS, STEP_UP_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";
import { SESSION_COOKIE, sha256Hex } from "@/lib/api/staff-session";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "x".repeat(48); // test-only value
const COOKIE = "e".repeat(40);
const HASH = "pbkdf2-sha256$1$SECRETSALT$SECRETHASHVALUE";
const iso = () => new Date().toISOString();
let ip = 0;

const get = (q = "", o: { cookie?: boolean; token?: boolean; reason?: string | null } = {}) => {
  const headers: Record<string, string> = { "X-Real-IP": `10.94.${Math.floor(++ip / 250)}.${(ip % 250) + 1}` };
  if (o.reason !== null) headers["x-export-reason"] = encodeURIComponent(o.reason ?? "weekly report"); // LM-ADM-13
  if (o.cookie) headers.cookie = `${SESSION_COOKIE}=${COOKIE}`;
  if (o.token) headers["x-admin-token"] = TOKEN;
  return exportRoute.GET(new Request(`https://x.test/api/v1/admin/leads/export${q}`, { headers }));
};
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());
const decode = (b: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(b); // keeps the BOM

/** Minimal RFC 4180 reader (quotes, doubled quotes, newlines inside quotes). */
function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\r") { /* part of CRLF */ }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  return rows;
}
const body = async (r: Response) => parseCsv(decode(await bytes(r)));

const lead = (id: number, over: Record<string, unknown> = {}) => ({
  id, reference: `USAM-E${String(id).padStart(5, "0")}`, createdAt: "2026-11-30 10:00:00", kind: "general", status: "received",
  name: `Name${id}`, email: `e${id}@example.org`, organization: null, message: "hello there", locale: "en", marketingOptIn: false,
  phone: "+20 100 000 0000", role: "Head", country: "Egypt", userId: "u_secret", ...over,
});
const audit = () => store.tables.admin_audit as { action: string; result: string; actorId: number | null; role: string | null; afterJson: string | null; targetType: string | null }[];
const exportAudit = () => audit().filter((a) => a.action === "leads:export" && a.result === "success");

async function seedSession(role: string, stepUp: boolean) {
  store.tables.staff_users = [{
    passwordHash: HASH, failedCount: 0, mfaLastStep: 0, mfaSecretEnc: "v1:x:y", id: 1, email: `${role}@example.test`, displayName: role,
    role, createdAt: iso(), disabledAt: null, lockedUntil: null, mfaEnabledAt: iso(),
  }];
  store.tables.staff_sessions = [{
    id: await sha256Hex(COOKIE), userId: 1, createdAt: iso(), lastSeenAt: iso(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    ipHash: null, userAgent: null, stage: "full", mfaVerifiedAt: stepUp ? iso() : null,
  }];
}

beforeEach(() => {
  resetRateLimits();
  auditFault.on = false;
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], staff_users: [], staff_sessions: [], enquiries: [lead(3, { kind: "enterprise" }), lead(2, { status: "triaged", kind: "enterprise" }), lead(1)] };
});

describe("permission and step-up", () => {
  it("leads:export is Super Admin and Admin only, and needs a step-up", () => {
    expect(ROUTE_PERMISSIONS["GET /api/v1/admin/leads/export"]).toBe("leads:export");
    expect(roleHas("super_admin", "leads:export")).toBe(true);
    expect(roleHas("admin", "leads:export")).toBe(true);
    expect(roleHas("lead_inbox_agent", "leads:export")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("leads:export");
  });

  it("no credentials: 401 and no data", async () => {
    const r = await get();
    expect(r.status).toBe(401);
    expect(await r.text()).not.toContain("e1@example.org");
  });

  it("Lead Inbox Agent: 403 forbidden, no data, no export entry", async () => {
    await seedSession("lead_inbox_agent", true);
    const r = await get("", { cookie: true });
    expect(r.status).toBe(403);
    const text = await r.text();
    expect(text).not.toContain("e1@example.org");
    expect(text).toContain('"forbidden"');
    expect(exportAudit()).toHaveLength(0);
  });

  it("no fresh MFA: 403 step_up_required, no data, no export entry", async () => {
    await seedSession("admin", false);
    const r = await get("", { cookie: true });
    expect(r.status).toBe(403);
    const text = await r.text();
    expect(JSON.parse(text).error.code).toBe("step_up_required");
    expect(text).not.toContain("e1@example.org");
    expect(exportAudit()).toHaveLength(0);
  });

  it("no audit key: refused (503) and no file", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    const r = await get("", { token: true });
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain("e1@example.org");
  });
});

describe("the file", () => {
  it("Admin with a fresh code: 200, CSV headers, BOM, only the list fields", async () => {
    await seedSession("admin", true);
    const r = await get("", { cookie: true });
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="usam-leads-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(r.headers.get("x-export-rows")).toBe("3");
    expect(r.headers.get("x-export-truncated")).toBe("false");
    const b = await bytes(r);
    expect([...b.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = decode(b);
    const rows = parseCsv(text);
    expect(rows[0]).toEqual([...STAFF_LIST_FIELDS]);
    expect(rows).toHaveLength(4);
    for (const secret of ["+20 100 000 0000", "Head", "Egypt", "u_secret"]) expect(text).not.toContain(secret);
  });

  it("Super Admin works too", async () => {
    await seedSession("super_admin", true);
    expect((await get("", { cookie: true })).status).toBe(200);
  });

  it("applies the list filters; an unknown value is 422", async () => {
    const both = await body(await get("?status=received&kind=enterprise", { token: true }));
    expect(both.slice(1).map((c) => c[1])).toEqual(["USAM-E00003"]);
    const st = await body(await get("?status=received", { token: true }));
    expect(st.slice(1).map((c) => c[1])).toEqual(["USAM-E00003", "USAM-E00001"]);
    expect((await get("?status=recieved", { token: true })).status).toBe(422);
    expect((await get("?kind=vip", { token: true })).status).toBe(422);
  });

  it("stops at the cap, says so in a header and a final note row", async () => {
    const many = [];
    for (let id = EXPORT_MAX_ROWS + 2; id >= 1; id--) many.push(lead(id));
    store.tables.enquiries = many;
    const r = await get("", { token: true });
    expect(r.status).toBe(200);
    expect(r.headers.get("x-export-rows")).toBe(String(EXPORT_MAX_ROWS));
    expect(r.headers.get("x-export-truncated")).toBe("true");
    const rows = parseCsv(decode(await bytes(r)));
    expect(rows).toHaveLength(1 + EXPORT_MAX_ROWS); // no fake note row; the header says it was cut
    expect(rows[1][0]).toBe(String(EXPORT_MAX_ROWS + 2)); // newest first
    expect(rows.every((row) => !String(row[0]).startsWith("#"))).toBe(true);
    expect(JSON.parse(exportAudit()[0].afterJson as string)).toMatchObject({ count: EXPORT_MAX_ROWS, truncated: true });
  });
});

describe("cells", () => {
  it("neutralises spreadsheet formulas (= + - @ tab CR) and leaves normal text alone", async () => {
    store.tables.enquiries = [lead(1, { name: "=HYPERLINK(\"http://x\")", organization: "+1", message: "-2+3", email: "@SUM(A1)" }), lead(2, { name: "\tTab", organization: "\rCR", message: "a=b" })];
    const rows = await body(await get("", { token: true }));
    const idx = (f: string) => STAFF_LIST_FIELDS.indexOf(f as (typeof STAFF_LIST_FIELDS)[number]);
    expect(rows[1][idx("name")]).toBe("'=HYPERLINK(\"http://x\")");
    expect(rows[1][idx("organization")]).toBe("'+1");
    expect(rows[1][idx("message")]).toBe("'-2+3");
    expect(rows[1][idx("email")]).toBe("'@SUM(A1)");
    expect(rows[2][idx("name")]).toBe("'\tTab");
    expect(rows[2][idx("organization")]).toBe("'\rCR");
    expect(rows[2][idx("message")]).toBe("a=b");
  });

  it("also neutralises formulas after leading spaces or quotes, and a leading newline", async () => {
    store.tables.enquiries = [lead(1, { name: " =1+1", organization: "\"=2", message: "\n=3", email: "'@x" })];
    const rows = await body(await get("", { token: true }));
    const idx = (f: string) => STAFF_LIST_FIELDS.indexOf(f as (typeof STAFF_LIST_FIELDS)[number]);
    expect(rows[1][idx("name")]).toBe("' =1+1");
    expect(rows[1][idx("organization")]).toBe("'\"=2");
    expect(rows[1][idx("message")]).toBe("'\n=3");
    expect(rows[1][idx("email")]).toBe("''@x");
  });

  it("escapes commas, quotes and newlines, and keeps Arabic intact", async () => {
    const message = "سطر أول، مع فاصلة\nقال \"مرحبا\", شكرًا";
    store.tables.enquiries = [lead(1, { name: "أحمد محمد", organization: "Acme, Inc.", message })];
    const r = await get("", { token: true });
    const raw = decode(await bytes(r));
    expect(raw).toContain('"Acme, Inc."');
    expect(raw).toContain('""مرحبا""');
    const rows = parseCsv(raw);
    expect(rows).toHaveLength(2);
    const idx = (f: string) => STAFF_LIST_FIELDS.indexOf(f as (typeof STAFF_LIST_FIELDS)[number]);
    expect(rows[1][idx("name")]).toBe("أحمد محمد");
    expect(rows[1][idx("organization")]).toBe("Acme, Inc.");
    expect(rows[1][idx("message")]).toBe(message);
  });

  it("csvCell basics", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("=1+1")).toBe("'=1+1");
  });
});

describe("audit", () => {
  it("one entry with the row count and filters, written for the actor, with no lead data", async () => {
    await seedSession("admin", true);
    const r = await get("?status=received", { cookie: true });
    expect(r.status).toBe(200);
    const rows = exportAudit();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: 1, role: "admin", targetType: "leads" });
    expect(JSON.parse(rows[0].afterJson as string)).toEqual({ count: 2, truncated: false, status: "received" });
    const all = JSON.stringify(rows[0]);
    for (const data of ["Name1", "e1@example.org", "hello there", "USAM-E00001"]) expect(all).not.toContain(data);
  });

  it("a missing, short or long reason is 422: no file, no entry, no rate slot used", async () => {
    await seedSession("admin", true);
    for (const reason of [null, "", "abcd", "   abc   ", "a".repeat(201)]) {
      const r = await get("", { cookie: true, reason });
      expect(r.status, String(reason)).toBe(422);
      expect(r.headers.get("content-type")).not.toContain("text/csv");
    }
    expect(exportAudit()).toHaveLength(0);
    for (let i = 0; i < 10; i++) expect((await get("", { cookie: true })).status).toBe(200);
  });

  it("the reason is stored decoded and trimmed in the audit row, not in afterJson", async () => {
    await seedSession("admin", true);
    expect((await get("", { cookie: true, reason: "  سبب التقرير  " })).status).toBe(200);
    const row = store.tables.admin_audit.find((a) => a.action === "leads:export" && a.result === "success") as unknown as { reason: string; afterJson: string };
    expect(row.reason).toBe("سبب التقرير");
    expect(row.afterJson).not.toContain("سبب");
  });

  it("the required audit write fails: 503, no CSV, no lead data, no entry", async () => {
    await seedSession("admin", true);
    auditFault.on = true;
    for (const o of [{ cookie: true }, { token: true }]) {
      const r = await get("", o);
      expect(r.status).toBe(503);
      expect(r.headers.get("content-type")).not.toContain("text/csv");
      expect(r.headers.get("content-disposition")).toBeNull();
      const raw = decode(await bytes(r));
      expect(raw.startsWith("\uFEFF")).toBe(false);
      expect(JSON.parse(raw).error.code).toBe("dependency_unavailable");
      for (const data of ["Name1", "e1@example.org", "hello there", "USAM-E00001"]) expect(raw).not.toContain(data);
    }
    expect(exportAudit()).toHaveLength(0);
  });
});

describe("rate cap (10 an hour per staff user)", () => {
  it("11th export is 429 with the usual body; the break-glass token has its own bucket", async () => {
    await seedSession("admin", true);
    for (let i = 0; i < 10; i++) expect((await get("", { cookie: true })).status).toBe(200);
    const r = await get("", { cookie: true });
    expect(r.status).toBe(429);
    expect(r.headers.get("content-type")).not.toContain("text/csv");
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
    const text = await r.text();
    const err = JSON.parse(text).error;
    expect(err).toMatchObject({ code: "rate_limited", retryable: true });
    expect(text).not.toContain("e1@example.org");
    expect(exportAudit()).toHaveLength(10); // the refused try wrote no export entry
    // The same staff user stays blocked; the token is counted on its own.
    expect((await get("", { cookie: true })).status).toBe(429);
    for (let i = 0; i < 10; i++) expect((await get("", { token: true })).status).toBe(200);
    expect((await get("", { token: true })).status).toBe(429);
  });

  it("failed tries (audit down, or no audit key: 503) do not use up a slot", async () => {
    await seedSession("admin", true);
    auditFault.on = true;
    for (let i = 0; i < 10; i++) expect((await get("", { cookie: true })).status).toBe(503);
    auditFault.on = false;
    const key = ENV.USAM_AUDIT_HMAC_KEY;
    delete ENV.USAM_AUDIT_HMAC_KEY;
    for (let i = 0; i < 10; i++) expect((await get("", { cookie: true })).status).toBe(503);
    ENV.USAM_AUDIT_HMAC_KEY = key;
    // All 10 slots are still free: 10 delivered files, then the 11th is refused.
    for (let i = 0; i < 10; i++) expect((await get("", { cookie: true })).status).toBe(200);
    const r = await get("", { cookie: true });
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("parallel requests at cap minus 1: one 200 and one 429 (the slot is reserved at check time)", async () => {
    await seedSession("admin", true);
    for (let i = 0; i < 9; i++) expect((await get("", { cookie: true })).status).toBe(200);
    const statuses = (await Promise.all([get("", { cookie: true }), get("", { cookie: true })])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 429]);
  });

  it("at cap minus 1, a failed audit gives the slot back", async () => {
    await seedSession("admin", true);
    for (let i = 0; i < 9; i++) expect((await get("", { cookie: true })).status).toBe(200);
    auditFault.on = true;
    expect((await get("", { cookie: true })).status).toBe(503);
    auditFault.on = false;
    expect((await get("", { cookie: true })).status).toBe(200); // the 10th slot came back
    expect((await get("", { cookie: true })).status).toBe(429);
  });

  it("retryMinutes rounds Retry-After seconds up and ignores a missing or bad value", () => {
    expect(retryMinutes("1")).toBe(1);
    expect(retryMinutes("60")).toBe(1);
    expect(retryMinutes("61")).toBe(2);
    expect(retryMinutes("3600")).toBe(60);
    for (const bad of [null, "", "abc", "0", "-5"]) expect(retryMinutes(bad)).toBeUndefined();
  });

  it("exportLimitedIn names the wait in English and Arabic; exportLimited is the fallback", () => {
    const en = adminCopy.en.leads;
    const ar = adminCopy.ar.leads;
    expect(en.exportLimitedIn(1)).toContain("Try again in 1 minute.");
    expect(en.exportLimitedIn(12)).toContain("Try again in 12 minutes.");
    expect(ar.exportLimitedIn(12)).toContain("بعد 12 دقيقة");
    expect(ar.exportLimitedIn(1)).toContain("بعد دقيقة واحدة.");
    expect(ar.exportLimitedIn(2)).toContain("بعد دقيقتين.");
    expect(ar.exportLimitedIn(5)).toContain("بعد 5 دقائق.");
    expect(ar.exportLimitedIn(10)).toContain("بعد 10 دقائق.");
    expect(ar.exportLimitedIn(60)).toContain("بعد 60 دقيقة.");
    expect(en.exportLimited).not.toMatch(/\d+ minute/);
    expect(ar.exportLimited.length).toBeGreaterThan(0);
  });

  it("refused tries (no step-up) do not use up the cap", async () => {
    await seedSession("admin", false);
    for (let i = 0; i < 12; i++) expect((await get("", { cookie: true })).status).toBe(403);
    await seedSession("admin", true);
    expect((await get("", { cookie: true })).status).toBe(200);
  });

  it("invalid filters (422) do not use up the cap", async () => {
    await seedSession("admin", true);
    for (let i = 0; i < 12; i++) expect((await get("?kind=nope", { cookie: true })).status).toBe(422);
    expect((await get("", { cookie: true })).status).toBe(200);
  });
});

describe("formula guard: look-alike starts", () => {
  const FW = ["\uFF1D", "\uFF0B", "\uFF0D", "\uFF20"]; // full-width = + - @
  const MINUS = "\u2212";
  const INVISIBLE = ["\u200B", "\u200C", "\u200D", "\uFEFF", "\u2060", "\u061C", "\u2066", "\u2069", "\u206F"];

  it("full-width = + - @ get the apostrophe", () => {
    for (const c of FW) expect(csvCell(`${c}1+1`)).toBe(`'${c}1+1`);
  });

  it("the minus sign U+2212 gets the apostrophe", () => {
    expect(csvCell(`${MINUS}2+3`)).toBe(`'${MINUS}2+3`);
  });

  it("invisible characters before a formula character are seen through", () => {
    for (const z of INVISIBLE) {
      expect(csvCell(`${z}=1+1`)).toBe(`'${z}=1+1`);
      expect(csvCell(`${z}${z} @x`)).toBe(`'${z}${z} @x`);
      expect(csvCell(`${z}${FW[0]}1`)).toBe(`'${z}${FW[0]}1`);
      expect(csvCell(`${z}${MINUS}1`)).toBe(`'${z}${MINUS}1`);
    }
  });

  it("normal text stays untouched: Arabic, numbers inside text, invisible chars without a formula start", () => {
    for (const s of ["أحمد = محمد", "مرحبا بك", "١٢٣-٤", "Order 5-3", "a=b", "x\uFF1Dy", "5\u22123", "\u200Babc", "\u200B", "\uFEFFنص", "Ｆｕｌｌ"]) {
      expect(csvCell(s)).toBe(s);
    }
  });

  it("the route applies it to stored values", async () => {
    store.tables.enquiries = [
      lead(1, { name: "\uFF1DHYPERLINK(1)", organization: "\u200B=2", message: "\u22123", email: "\uFEFF\uFF20x" }),
    ];
    const rows = await body(await get("", { token: true }));
    const idx = (f: string) => STAFF_LIST_FIELDS.indexOf(f as (typeof STAFF_LIST_FIELDS)[number]);
    expect(rows[1][idx("name")]).toBe("'\uFF1DHYPERLINK(1)");
    expect(rows[1][idx("organization")]).toBe("'\u200B=2");
    expect(rows[1][idx("message")]).toBe("'\u22123");
    expect(rows[1][idx("email")]).toBe("'\uFEFF\uFF20x");
  });
});
