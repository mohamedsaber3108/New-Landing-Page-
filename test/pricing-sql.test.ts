// Upgrade phases 4 and 5 on a real SQLite: migration 0017, the admin routes, publishing, restore, two editors,
// the public answer, and exchange rates with the provider down, late or wrong. The provider is never called from CI.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
const state: { sqlite: DatabaseSyncType } = { sqlite: new DatabaseSync(":memory:") };
function exec(sqlText: string, params: unknown[], method: string) {
  const st = state.sqlite.prepare(sqlText);
  if (method === "run") { st.run(...(params as never[])); return { rows: [] as unknown[] }; }
  const rows = st.all(...(params as never[])).map((r) => Object.values(r as object));
  return { rows: method === "get" ? (rows[0] ?? []) : rows };
}
const db = drizzle(async (s, p, m) => exec(s, p, m), async (queries) => {
  state.sqlite.exec("BEGIN");
  try { const out = queries.map((q) => exec(q.sql, q.params, q.method)); state.sqlite.exec("COMMIT"); return out; } catch (e) { state.sqlite.exec("ROLLBACK"); throw e; }
}, { schema });
vi.mock("@/db", () => ({ getDb: () => db }));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as pricing from "@/app/api/v1/admin/pricing/route";
import * as fx from "@/app/api/v1/admin/fx/route";
import * as plans from "@/app/api/v1/plans/route";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { INFO_EGP, STALE_MS, fxStatus, getRates, refreshRates, resetFxState } from "@/lib/pricing/fx";
import { priceKey, type Catalogue } from "@/lib/pricing/schema";
import { clearPlansCache } from "@/lib/pricing/store";

const ENV = process.env as Record<string, string | undefined>;
const TOKEN = "q".repeat(48); // test-only value
const R = "A clear reason for the change";
const sql = (f: string) => { for (const s of readFileSync(path.resolve(__dirname, "../drizzle", f), "utf8").split("--> statement-breakpoint")) if (s.trim()) state.sqlite.exec(s); };
const all = (q: string) => state.sqlite.prepare(q).all() as Record<string, unknown>[];
const tables = () => all("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('fx_rates','pricing_catalogue','pricing_versions')").length;

let ip = 0;
type Handler = (r: Request) => Promise<Response>;
async function call(h: Handler, method: string, body?: unknown, query = "") {
  const res = await h(new Request(`https://x.test/api/v1/admin/x${query}`, { method, headers: { "x-admin-token": TOKEN, "X-Real-IP": `10.94.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }));
  const j = (await res.json()) as { data?: Record<string, never>; error?: { code: string; message: string } };
  return { status: res.status, data: j.data as Record<string, unknown> | undefined, error: j.error };
}
const load = async () => (await call(pricing.GET, "GET")).data as unknown as { draft: { content: Catalogue; revision: number } | null; published: { content: Catalogue } | null; versions: { id: number; summary: string }[]; changes: string[] };
const publicPlans = async (region: string, lang: string) => ((await (await plans.GET(new Request(`https://x.test/api/v1/plans?region=${region}&lang=${lang}`))).json()) as { data: { plans: { products: { id: string; plans: { id: string; price: { month: { amount: number; currency: string } } }[]; features: { id: string; label: string; values: Record<string, unknown> }[] }[] } | null } }).data.plans;

/** Provider answers, and 200 for the product pricing pages. */
let provider: () => Response | Promise<Response>;
const goodRates = (over: Record<string, number> = {}) => () => Response.json({ result: "success", base_code: "USD", rates: { USD: 1, EGP: 54, INR: 95, SAR: 3.75, EUR: 0.85, ...over } });
let calls = 0;

beforeEach(() => {
  state.sqlite = new DatabaseSync(":memory:");
  sql("0007_tiresome_slyde.sql"); sql("0017_pricing.sql");
  ENV.USAM_ADMIN_TOKEN = TOKEN; ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  resetRateLimits(); resetFxState(); clearPlansCache();
  calls = 0; provider = goodRates();
  vi.stubGlobal("fetch", async (url: string | URL) => {
    if (String(url).includes("er-api.com")) { calls++; return provider(); }
    return new Response("ok");
  });
});
afterEach(() => { delete ENV.USAM_AUDIT_HMAC_KEY; delete ENV.USAM_ADMIN_TOKEN; vi.unstubAllGlobals(); });

/** Seed, make Education ready, publish. */
async function goPublic(): Promise<Catalogue> {
  expect((await call(pricing.PUT, "PUT", { seed: true, revision: 0, reason: R })).status).toBe(200);
  await refreshRates(Date.now(), true);
  const c = (await load()).draft!.content;
  const p = c.products.find((x) => x.id === "education")!;
  c.policyChecked = true; p.pricesPublic = true;
  for (const f of p.features) if (f.status === "confirm") { f.status = "live"; f.evidence = "/docs/education/courses"; }
  p.siteCheck = { url: "https://edu.usamif.com/pricing", key: priceKey(p) };
  expect(await call(pricing.PUT, "PUT", { content: c, revision: 1, reason: R })).toMatchObject({ status: 200 });
  expect(await call(pricing.POST, "POST", { action: "publish", revision: 2, reason: R })).toMatchObject({ status: 200 });
  return c;
}

describe("migration 0017", () => {
  it("goes up, down and up again, and only adds", () => {
    expect(readFileSync(path.resolve(__dirname, "../drizzle/0017_pricing.sql"), "utf8")).not.toMatch(/\b(DROP|ALTER|DELETE|INSERT|UPDATE)\s/i);
    expect(tables()).toBe(3);
    sql("down/0017_pricing.down.sql"); expect(tables()).toBe(0);
    sql("0017_pricing.sql"); expect(tables()).toBe(3);
  });
});

describe("draft, publish, restore", () => {
  it("the owner's example: 2 courses become 3, live in both languages with no rebuild", async () => {
    const c = await goPublic();
    const limit = async (lang: string) => (await publicPlans("EG", lang))!.products[0].features.find((f) => f.id === "active-courses")!.values.pro;
    expect(await limit("en")).toBe("2");
    c.products.find((p) => p.id === "education")!.features.find((f) => f.id === "active-courses")!.values.pro = 3;
    expect((await call(pricing.PUT, "PUT", { content: c, revision: 0, reason: R })).status).toBe(200);
    expect((await load()).changes).toEqual(["education.active-courses.values.pro 2 -> 3"]);
    expect(await limit("en")).toBe("2"); // A draft changes nothing.
    expect((await call(pricing.POST, "POST", { action: "publish", revision: 1, reason: R })).status).toBe(200);
    expect([await limit("en"), await limit("ar")]).toEqual(["3", "3"]);
    const first = (await load()).versions.at(-1)!;
    expect((await call(pricing.POST, "POST", { action: "restore", version: first.id, reason: R })).status).toBe(200);
    expect(await limit("en")).toBe("2");
    expect((await load()).versions).toHaveLength(3);
  });
  it("add a plan and a feature, reorder and hide", async () => {
    const c = await goPublic();
    const p = c.products.find((x) => x.id === "education")!;
    p.plans.push({ ...structuredClone(p.plans.at(-1)!), id: "student", name: { en: "Student", ar: "طالب" }, highlight: false });
    for (const f of p.features) f.values.student = f.values.max;
    p.features.unshift({ id: "live-session", label: { en: "Live session each month", ar: "لقاء مباشر كل شهر" }, values: { student: true }, visible: true, status: "live", evidence: "/docs/education/courses" });
    p.plans.find((x) => x.id === "pro")!.visible = false;
    await call(pricing.PUT, "PUT", { content: c, revision: 0, reason: R });
    expect(await call(pricing.POST, "POST", { action: "publish", revision: 1, reason: R })).toMatchObject({ status: 200 });
    const v = (await publicPlans("EG", "ar"))!.products[0];
    expect(v.plans.map((x) => x.id)).toEqual(["max", "student"]);
    expect(v.features[0]).toMatchObject({ label: "لقاء مباشر كل شهر", values: { student: true, max: false } });
    // Published before, so it cannot be deleted.
    p.plans = p.plans.filter((x) => x.id !== "student"); p.features.shift(); for (const f of p.features) delete f.values.student;
    expect(await call(pricing.PUT, "PUT", { content: c, revision: 0, reason: R })).toMatchObject({ status: 422, error: { message: expect.stringContaining("education.student") } });
  });
  it("two editors: the second save is refused and nothing is overwritten", async () => {
    await call(pricing.PUT, "PUT", { seed: true, revision: 0, reason: R });
    const c = (await load()).draft!.content;
    expect((await call(pricing.PUT, "PUT", { content: c, revision: 1, reason: R })).status).toBe(200);
    expect(await call(pricing.PUT, "PUT", { content: c, revision: 1, reason: R })).toMatchObject({ status: 409 });
    expect(await call(pricing.POST, "POST", { action: "publish", revision: 1, reason: R })).toMatchObject({ status: 409 });
  });
  it("forcing the button does not show prices before every line is ready", async () => {
    await call(pricing.PUT, "PUT", { seed: true, revision: 0, reason: R });
    const c = (await load()).draft!.content;
    c.products.find((x) => x.id === "career")!.pricesPublic = true;
    await call(pricing.PUT, "PUT", { content: c, revision: 1, reason: R });
    expect(await call(pricing.POST, "POST", { action: "publish", revision: 2, reason: R })).toMatchObject({ status: 409, error: { message: expect.stringContaining("career") } });
    expect(await publicPlans("EG", "en")).toBeNull();
  });
  it("every write is in the activity log first, and no log means no change", async () => {
    await call(pricing.PUT, "PUT", { seed: true, revision: 0, reason: R });
    expect(all("SELECT action, result FROM admin_audit").at(-1)).toEqual({ action: "pricing:edit-draft", result: "success" });
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await call(pricing.DELETE, "DELETE", { reason: R })).status).toBe(503);
    expect(all("SELECT state FROM pricing_catalogue")).toHaveLength(1);
  });
  it("a bad document, no reason or a broken store never changes anything", async () => {
    expect((await call(pricing.PUT, "PUT", { content: { products: [] }, revision: 0, reason: R })).status).toBe(422);
    expect((await call(pricing.PUT, "PUT", { seed: true, revision: 0 })).status).toBe(422);
    sql("down/0017_pricing.down.sql");
    expect((await call(pricing.GET, "GET")).status).toBe(503);
    expect(await publicPlans("EG", "en")).toBeNull();
  });
});

describe("the public answer", () => {
  it("has the right currency, and no draft, proof or rate", async () => {
    await goPublic();
    const price = async (r: string) => (await publicPlans(r, "en"))!.products[0].plans.find((x) => x.id === "pro")!.price.month;
    expect(await price("EG")).toMatchObject({ amount: 349, currency: "EGP" });
    expect(await price("IN")).toMatchObject({ currency: "INR", approximate: true });
    expect(await price("US")).toMatchObject({ amount: 6.99, currency: "USD" });
    const text = JSON.stringify(await publicPlans("IN", "en"));
    expect(text).not.toMatch(/evidence|perUsd|"rates"|siteCheck|career/);
  });
});

describe("exchange rates", () => {
  const DAY = 86_400_000;
  it("refresh once when old, and keep EGP out of the usable rates", async () => {
    const now = Date.now();
    expect((await getRates(now)).get("INR")).toBe(95);
    expect((await getRates(now)).has("EGP")).toBe(false);
    expect(all(`SELECT per_usd FROM fx_rates WHERE currency='${INFO_EGP}'`)).toHaveLength(1);
    expect(all("SELECT 1 FROM fx_rates WHERE currency='EGP'")).toHaveLength(0);
    expect(calls).toBe(1);
  });
  it("provider down: last good rates, one try an hour, then USD only after 72 hours", async () => {
    const now = Date.now();
    await getRates(now);
    provider = () => { throw new Error("down"); };
    expect((await getRates(now + DAY)).get("INR")).toBe(95);
    await getRates(now + DAY + 60_000);
    expect(calls).toBe(2);
    expect((await getRates(now + STALE_MS + 1000)).size).toBe(0);
  });
  it.each([["a wrong base", { base_code: "EUR" }], ["a zero rate", { rates: { INR: 0 } }], ["an error answer", { result: "error" }]])("%s is not accepted", async (_n, bad) => {
    provider = () => Response.json({ result: "success", base_code: "USD", rates: { INR: 95 }, ...bad });
    expect(await refreshRates(Date.now(), true)).toBe(false);
    expect((await getRates()).size).toBe(0);
  });
  it("a move above 20% waits for staff", async () => {
    await refreshRates(Date.now(), true);
    provider = goodRates({ INR: 9.5, SAR: 3.8 });
    await refreshRates(Date.now(), true);
    const rates = await getRates();
    expect([rates.get("INR"), rates.get("SAR")]).toEqual([95, 3.8]);
    expect((await fxStatus())!.attention).toEqual([{ currency: "INR", now: 95, offered: 9.5 }]);
    expect((await call(fx.POST, "POST", { action: "auto", currency: "INR", reason: R })).status).toBe(200);
    expect((await getRates()).get("INR")).toBe(9.5);
  });
  it("a manual rate stays until staff return it, and EGP is refused", async () => {
    expect((await call(fx.POST, "POST", { action: "manual", currency: "SAR", perUsd: 3.7, reason: R })).status).toBe(200);
    await refreshRates(Date.now(), true);
    expect((await getRates(Date.now() + 10 * DAY)).get("SAR")).toBe(3.7);
    expect((await call(fx.POST, "POST", { action: "manual", currency: "EGP", perUsd: 54, reason: R })).status).toBe(422);
  });
});
