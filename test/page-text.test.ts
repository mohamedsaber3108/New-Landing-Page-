// P6.0 to P6.4: editable page text. Draft in both languages, publish only when both are complete,
// history and one-step restore, reset to the built-in text, link rules (https on usamif.com),
// announcement window. Audited without the text itself.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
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
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as entryRoute from "@/app/api/v1/admin/content/entry/route";
import { CONTENT_KEYS, contentKeyDef, isUsamHttps, validateValues } from "@/lib/content/registry";
import { cairoLocalToMs } from "@/lib/content/cairo-time";
import { readPublishedOverrides } from "@/lib/content/store";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "p".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.93.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const call = (method: "PUT" | "DELETE" | "POST", body: unknown) =>
  (entryRoute[method] as (r: Request) => Promise<Response>)(new Request("https://x.test/api/v1/admin/content/entry", { method, headers: headers(), body: JSON.stringify(body) }));
type Got = { builtIn: Record<string, Record<string, string>>; published: Record<string, Record<string, string>> | null; draft: Record<string, Record<string, string>> | null; versions: Array<{ id: number; locale: string; publishedAt: string }> };
const get = async (key: string) => ((await (await entryRoute.GET(new Request(`https://x.test/api/v1/admin/content/entry?key=${key}`, { headers: headers() }))).json()) as { data: Got }).data;
const audit = () => store.tables.admin_audit as Array<{ action: string; result: string; targetId: string | null; afterJson: string | null }>;
const R = "A clear reason for the change";

const maint = (en: string, ar: string) => ({ key: "maintenance", values: { en: { message: en }, ar: { message: ar } }, reason: R });

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], content_entries: [], content_versions: [] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("registry rules", () => {
  it("lists home, contact, announcement, maintenance, contact_off and every product", () => {
    const keys = CONTENT_KEYS.map((k) => k.key);
    for (const k of ["home", "contact", "announcement", "maintenance", "contact_off", "product_education", "product_career", "product_freelancing", "product_kids"]) expect(keys).toContain(k);
  });
  it("links: https on usamif.com or a subdomain only", () => {
    expect(isUsamHttps("https://usamif.com/x")).toBe(true);
    expect(isUsamHttps("https://edu.usamif.com")).toBe(true);
    expect(isUsamHttps("http://edu.usamif.com")).toBe(false);
    expect(isUsamHttps("https://usamif.com.evil.example")).toBe(false);
    expect(isUsamHttps("https://evilusamif.com")).toBe(false);
    expect(isUsamHttps("https://user:pw@usamif.com")).toBe(false);
    expect(isUsamHttps("javascript:alert(1)")).toBe(false);
  });
  it("plain text only, length limits, tag limits", () => {
    const def = contentKeyDef("product_education")!;
    const ok = def.builtIn("en");
    expect(validateValues(def, ok)).toBeNull();
    expect(validateValues(def, { ...ok, description: "<b>x</b>" })).toMatch(/plain text/);
    expect(validateValues(def, { ...ok, description: "" })).toMatch(/empty/);
    expect(validateValues(def, { ...ok, tags: "a\nb\nc\nd\ne\nf\ng" })).toMatch(/tags/);
    expect(validateValues(def, { ...ok, siteUrl: "http://edu.usamif.com" })).toMatch(/https/);
    expect(validateValues(def, { ...ok, pricingUrl: "" })).toBeNull();
  });
  it("announcement: a link needs link text, the end follows the start, a site path is a fine link", () => {
    const def = contentKeyDef("announcement")!;
    expect(validateValues(def, { text: "Hello", linkLabel: "", linkUrl: "/pricing", startsAt: "", endsAt: "" })).toMatch(/link text/);
    expect(validateValues(def, { text: "Hello", linkLabel: "More", linkUrl: "/pricing", startsAt: "", endsAt: "" })).toBeNull();
    expect(validateValues(def, { text: "Hello", linkLabel: "", linkUrl: "", startsAt: "2026-12-25T10:00", endsAt: "2026-12-24T10:00" })).toMatch(/end/);
    expect(validateValues(def, { text: "", linkLabel: "", linkUrl: "", startsAt: "", endsAt: "" })).toMatch(/empty/);
  });
  it("Cairo time: winter is UTC+2, summer is UTC+3", () => {
    expect(cairoLocalToMs("2026-12-25T10:00")).toBe(Date.UTC(2026, 11, 25, 8, 0));
    expect(cairoLocalToMs("2026-07-01T10:00")).toBe(Date.UTC(2026, 6, 1, 7, 0));
    expect(cairoLocalToMs("nonsense")).toBeNull();
  });
});

describe("draft, publish, history, restore, reset", () => {
  it("GET: built-in text, nothing published or drafted", async () => {
    const g = await get("maintenance");
    expect(g.builtIn.en.message).toMatch(/updated/);
    expect(g.published).toBeNull();
    expect(g.draft).toBeNull();
  });
  it("a draft is saved for both languages, audited without the text, and is not public", async () => {
    expect((await call("PUT", maint("Back at noon.", "نعود عند الظهر."))).status).toBe(200);
    const g = await get("maintenance");
    expect(g.draft?.en.message).toBe("Back at noon.");
    expect(g.draft?.ar.message).toBe("نعود عند الظهر.");
    expect(await readPublishedOverrides()).toEqual({});
    const row = audit().find((a) => a.action === "pages:edit-draft")!;
    expect(row.targetId).toBe("site:maintenance");
    expect(JSON.stringify(audit())).not.toContain("Back at noon");
  });
  it("an empty language is refused at save and nothing is stored", async () => {
    const r = await call("PUT", maint("Back at noon.", ""));
    expect(r.status).toBe(422);
    expect(store.tables.content_entries).toHaveLength(0);
  });
  it("publish puts both languages live, removes the draft and writes a version for each", async () => {
    await call("PUT", maint("Back at noon.", "نعود عند الظهر."));
    expect((await call("POST", { key: "maintenance", action: "publish", reason: R })).status).toBe(200);
    const g = await get("maintenance");
    expect(g.draft).toBeNull();
    expect(g.published?.en.message).toBe("Back at noon.");
    expect(g.versions).toHaveLength(2);
    expect(g.versions[0].publishedAt).toBe(g.versions[1].publishedAt);
    expect((await readPublishedOverrides()).maintenance?.ar?.message).toBe("نعود عند الظهر.");
  });
  it("publish without a draft is a conflict", async () => {
    expect((await call("POST", { key: "maintenance", action: "publish", reason: R })).status).toBe(409);
  });
  it("restore brings back an older published version in one step", async () => {
    await call("PUT", maint("First.", "الأول."));
    await call("POST", { key: "maintenance", action: "publish", reason: R });
    const first = (await get("maintenance")).versions[0].publishedAt;
    await new Promise((r) => setTimeout(r, 5));
    await call("PUT", maint("Second.", "الثاني."));
    await call("POST", { key: "maintenance", action: "publish", reason: R });
    expect((await get("maintenance")).published?.en.message).toBe("Second.");
    expect((await call("POST", { key: "maintenance", action: "restore", at: first, reason: R })).status).toBe(200);
    const g = await get("maintenance");
    expect(g.published?.en.message).toBe("First.");
    expect(g.published?.ar.message).toBe("الأول.");
    expect(g.versions.length).toBe(6);
  });
  it("restore of an unknown version is a conflict", async () => {
    expect((await call("POST", { key: "maintenance", action: "restore", at: "2000-01-01T00:00:00.000Z", reason: R })).status).toBe(409);
  });
  it("reset removes the published text, so the built-in text shows again", async () => {
    await call("PUT", maint("X.", "س."));
    await call("POST", { key: "maintenance", action: "publish", reason: R });
    expect((await call("POST", { key: "maintenance", action: "reset", reason: R })).status).toBe(200);
    expect((await get("maintenance")).published).toBeNull();
    expect(await readPublishedOverrides()).toEqual({});
  });
  it("discard removes the draft only", async () => {
    await call("PUT", maint("X.", "س."));
    expect((await call("DELETE", { key: "maintenance", reason: R })).status).toBe(200);
    expect((await get("maintenance")).draft).toBeNull();
  });
  it("a link outside usamif.com is refused, for products", async () => {
    const def = contentKeyDef("product_education")!;
    const en = def.builtIn("en");
    const ar = def.builtIn("ar");
    const r = await call("PUT", { key: "product_education", values: { en: { ...en, siteUrl: "https://example.org" }, ar }, reason: R });
    expect(r.status).toBe(422);
  });
  it("a product edit is saved with shared links unified across languages", async () => {
    const def = contentKeyDef("product_career")!;
    const en = { ...def.builtIn("en"), description: "New English description.", siteUrl: "https://jobs.usamif.com/start" };
    const ar = { ...def.builtIn("ar"), description: "وصف عربي جديد.", siteUrl: "https://jobs.usamif.com/ignored" };
    expect((await call("PUT", { key: "product_career", values: { en, ar }, reason: R })).status).toBe(200);
    const g = await get("product_career");
    expect(g.draft?.ar.siteUrl).toBe("https://jobs.usamif.com/start");
  });
  it("an unknown key is refused", async () => {
    expect((await call("PUT", { key: "nope", values: { en: {}, ar: {} }, reason: R })).status).toBe(422);
  });
});

describe("migration 0015", () => {
  it("creates content_versions with an index, and the down file drops only it", () => {
    expect(readFileSync("drizzle/0015_content_versions.sql", "utf8")).toContain("CREATE TABLE `content_versions`");
    expect(readFileSync("drizzle/0015_content_versions.sql", "utf8")).not.toMatch(/DROP|DELETE|UPDATE|ALTER/);
    const down = readFileSync("drizzle/down/0015_content_versions.down.sql", "utf8");
    expect(down).toContain("DROP TABLE IF EXISTS `content_versions`");
    expect(down).not.toMatch(/DROP[^\n]*content_entries/);
  });
});
