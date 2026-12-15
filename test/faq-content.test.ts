// R14c: FAQ text. Draft save and discard are audited (fingerprint, no text); the
// questions keep their number; publish puts the draft live and removes it; reset
// returns to the built-in text; the public API follows; Admin cannot publish.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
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

import * as faqRoute from "@/app/api/v1/admin/content/faq/route";
import * as publicFaqRoute from "@/app/api/v1/faqs/route";
import { builtInFaq, publicFaq } from "@/lib/content/faq";
import { publicFaqs } from "@/lib/api/content";
import { roleHas, STEP_UP_PERMISSIONS } from "@/lib/api/staff-permissions";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.92.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const call = (method: "PUT" | "DELETE" | "POST", body: unknown) =>
  (faqRoute[method] as (r: Request) => Promise<Response>)(new Request("https://x.test/api/v1/admin/content/faq", { method, headers: headers(), body: JSON.stringify(body) }));
const get = async (locale = "en") => (await (await faqRoute.GET(new Request(`https://x.test/api/v1/admin/content/faq?locale=${locale}`, { headers: headers() }))).json()) as { data: { builtIn: unknown[]; published: { items: Array<{ title: string }> } | null; draft: { items: Array<{ title: string }> } | null } };
const publicApi = async (locale = "en") => ((await (await publicFaqRoute.GET(new Request(`https://x.test/api/v1/faqs?locale=${locale}`))).json()) as { data: { faqs: Array<{ id: string; question: string; answer: string }> } }).data.faqs;
const edited = (locale: "en" | "ar" = "en") => builtInFaq(locale).map((f, i) => (i === 0 ? { title: "EDITED QUESTION", body: f.body } : f));
const audit = () => store.tables.admin_audit as Array<{ action: string; result: string; targetId: string | null; afterJson: string | null }>;

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], content_entries: [] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("FAQ text drafts", () => {
  it("GET: built-in text, nothing published or drafted yet", async () => {
    const r = await get();
    expect(r.data.builtIn).toEqual(builtInFaq("en"));
    expect(r.data.published).toBeNull();
    expect(r.data.draft).toBeNull();
  });

  it("a saved draft is not public; the log holds a fingerprint, not the text", async () => {
    const res = await call("PUT", { locale: "en", items: edited(), reason: "clearer first answer" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect((await get()).data.draft?.items[0].title).toBe("EDITED QUESTION");
    expect(await publicApi()).toEqual(publicFaqs("en"));
    expect(await publicFaq("en")).toEqual(builtInFaq("en"));
    const rows = audit().filter((a) => a.action === "pages:edit-draft");
    expect(rows).toHaveLength(1);
    expect(JSON.parse(rows[0].afterJson!).draft).toMatch(/^[a-p]{16}$/);
    expect(JSON.stringify(audit())).not.toContain("EDITED QUESTION");
  });

  it("refuses a different number of questions, empty text, a missing reason", async () => {
    expect((await call("PUT", { locale: "en", items: edited().slice(1), reason: "drop one" })).status).toBe(422);
    expect((await call("PUT", { locale: "en", items: edited().map((f, i) => (i === 1 ? { ...f, body: " " } : f)), reason: "empty" })).status).toBe(422);
    expect((await call("PUT", { locale: "en", items: edited() })).status).toBe(422);
    expect(store.tables.content_entries).toHaveLength(0);
  });

  it("discard removes the draft (audited)", async () => {
    await call("PUT", { locale: "en", items: edited(), reason: "clearer first answer" });
    const res = await call("DELETE", { locale: "en", reason: "start again" });
    expect(((await res.json()) as { data: { deleted: boolean } }).data.deleted).toBe(true);
    expect((await get()).data.draft).toBeNull();
  });
});

describe("publish and reset", () => {
  it("publish puts the draft live (page text and API) and removes the draft; reset returns to built-in", async () => {
    await call("PUT", { locale: "ar", items: edited("ar"), reason: "clearer first answer" });
    const pub = await call("POST", { locale: "ar", action: "publish", reason: "owner approved" });
    expect(pub.status, await pub.clone().text()).toBe(200);
    expect((await get("ar")).data.draft).toBeNull();
    expect((await publicFaq("ar"))[0].title).toBe("EDITED QUESTION");
    expect((await publicApi("ar"))[0]).toEqual({ id: "faq-1", question: "EDITED QUESTION", answer: builtInFaq("ar")[0].body });
    expect(await publicFaq("en")).toEqual(builtInFaq("en"));
    const reset = await call("POST", { locale: "ar", action: "reset", reason: "back to built-in" });
    expect(((await reset.json()) as { data: { reset: boolean } }).data.reset).toBe(true);
    expect(await publicFaq("ar")).toEqual(builtInFaq("ar"));
    expect(audit().filter((a) => a.action === "pages:publish").map((a) => JSON.parse(a.afterJson!).published === null)).toEqual([false, true]);
  });

  it("publish with no draft: 409; reset with nothing published: no change", async () => {
    expect((await call("POST", { locale: "en", action: "publish", reason: "nothing there" })).status).toBe(409);
    const r = await call("POST", { locale: "en", action: "reset", reason: "nothing there" });
    expect(((await r.json()) as { data: { reset: boolean } }).data.reset).toBe(false);
  });

  it("Admin saves drafts but cannot publish; publish needs step-up", () => {
    expect(roleHas("admin", "pages:edit-draft")).toBe(true);
    expect(roleHas("admin", "pages:publish")).toBe(false);
    expect(roleHas("super_admin", "pages:publish")).toBe(true);
    expect(roleHas("lead_inbox_agent", "pages:view")).toBe(false);
    expect(STEP_UP_PERMISSIONS).toContain("pages:publish");
  });

  it("migration 0013 and its down file", () => {
    expect(readFileSync(path.resolve(__dirname, "../drizzle/0013_content_entries.sql"), "utf8")).toContain("CREATE UNIQUE INDEX `content_entries_key_locale_state_uq`");
    expect(readFileSync(path.resolve(__dirname, "../drizzle/down/0013_content_entries.down.sql"), "utf8")).toContain("DROP TABLE IF EXISTS `content_entries`");
  });
});
