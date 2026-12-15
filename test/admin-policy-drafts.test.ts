// R13c: policy text editing. Drafts are saved and discarded as audited writes
// (fingerprint in the log, never the text); the built-in sections must stay;
// publishing fromDraft puts the draft text live (pending marks kept) and removes it.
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
  asc: (c: unknown) => c,
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));
const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import * as draftRoute from "@/app/api/v1/admin/policies/draft/route";
import * as policiesRoute from "@/app/api/v1/admin/policies/route";
import { getPolicy, localizedPolicy } from "@/lib/legal/policies";
import { resolvePolicy } from "@/lib/legal/store";
import { resetRateLimits } from "@/lib/api/rate-limit";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.99.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const call = (handler: (r: Request) => Promise<Response>, method: string, body?: unknown, query = "") =>
  handler(new Request(`https://x.test/api/v1/admin/policies/draft${query}`, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) }));
const base = () => localizedPolicy(getPolicy("terms")!, "en");
const textFrom = (title: string) => {
  const p = base();
  return { title, scope: p.scope, appliesTo: p.appliesTo, sections: p.sections.map((s, i) => ({ id: s.id, heading: i === 0 ? "Edited heading" : s.heading, body: s.body })) };
};
const drafts = () => store.tables.policy_drafts as Array<{ policyType: string; locale: string; content: string; updatedBy: string | null }>;
const audit = () => store.tables.admin_audit as Array<{ action: string; result: string; targetId: string | null; beforeJson: string | null; afterJson: string | null }>;

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = { ...store.tables, admin_audit: [], policy_drafts: [], policy_publications: [] };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("GET /api/v1/admin/policies/draft", () => {
  it("no draft: the text in force (built-in here), every section", async () => {
    const res = await call(draftRoute.GET, "GET", undefined, "?type=terms&locale=en");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { source: string; text: { title: string; sections: unknown[] } } };
    expect(body.data.source).toBe("current");
    expect(body.data.text.title).toBe(base().title);
    expect(body.data.text.sections).toHaveLength(base().sections.length);
  });

  it("unknown type or locale: 422", async () => {
    expect((await call(draftRoute.GET, "GET", undefined, "?type=nope&locale=en")).status).toBe(422);
    expect((await call(draftRoute.GET, "GET", undefined, "?type=terms&locale=fr")).status).toBe(422);
  });
});

describe("PUT and DELETE /api/v1/admin/policies/draft", () => {
  it("saves a draft, GET returns it, the log has a fingerprint and no text", async () => {
    const res = await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("Draft title XYZ"), reason: "counsel edits round 1" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(drafts()).toHaveLength(1);
    expect(drafts()[0].updatedBy).toBe("break_glass");
    const got = (await (await call(draftRoute.GET, "GET", undefined, "?type=terms&locale=en")).json()) as { data: { source: string; text: { title: string } } };
    expect(got.data).toMatchObject({ source: "draft", text: { title: "Draft title XYZ" } });
    const rows = audit().filter((a) => a.action === "policies:edit-draft");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ result: "success", targetId: "terms:en" });
    expect(JSON.parse(rows[0].afterJson!).draft).toMatch(/^[a-p]{16}$/);
    expect(JSON.stringify(audit())).not.toContain("Draft title XYZ");
  });

  it("a second save replaces the first (one draft per policy and language)", async () => {
    await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("First"), reason: "counsel edits round 1" });
    await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("Second"), reason: "counsel edits round 2" });
    expect(drafts()).toHaveLength(1);
    expect(JSON.parse(drafts()[0].content).title).toBe("Second");
  });

  it("refuses changed structure, empty or too long text, and a missing reason; nothing saved", async () => {
    const moved = textFrom("T");
    moved.sections.reverse();
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: moved, reason: "counsel edits" })).status).toBe(422);
    const fewer = textFrom("T");
    fewer.sections.pop();
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: fewer, reason: "counsel edits" })).status).toBe(422);
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: { ...textFrom("T"), title: " " }, reason: "counsel edits" })).status).toBe(422);
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: { ...textFrom("T"), title: "x".repeat(201) }, reason: "counsel edits" })).status).toBe(422);
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("T") })).status).toBe(422);
    expect(drafts()).toHaveLength(0);
    expect(audit().filter((a) => a.action === "policies:edit-draft")).toHaveLength(0);
  });

  it("no audit key: refused before saving", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("T"), reason: "counsel edits" })).status).toBe(503);
    expect(drafts()).toHaveLength(0);
  });

  it("DELETE discards the draft (audited); with no draft it changes nothing", async () => {
    await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("T"), reason: "counsel edits" });
    const del = await call(draftRoute.DELETE, "DELETE", { policyType: "terms", locale: "en", reason: "start again" });
    expect(((await del.json()) as { data: { deleted: boolean } }).data.deleted).toBe(true);
    expect(drafts()).toHaveLength(0);
    const again = await call(draftRoute.DELETE, "DELETE", { policyType: "terms", locale: "en", reason: "start again" });
    expect(((await again.json()) as { data: { deleted: boolean } }).data.deleted).toBe(false);
    expect(audit().filter((a) => a.action === "policies:edit-draft").map((a) => JSON.parse(a.afterJson!).draft)).toEqual([expect.any(String), null]);
  });
});

describe("editor helpers (components/admin/admin-policy-editor.tsx)", () => {
  it("paragraphs round-trip through the editor (an empty line separates them)", async () => {
    const { toForm, fromForm } = await import("@/components/admin/admin-policy-editor");
    const text = { title: "T", scope: "S", appliesTo: "A", sections: [{ id: "a", heading: "H", body: ["One.", "Two."] }] };
    expect(toForm(text).sections[0].body).toBe("One.\n\nTwo.");
    expect(fromForm(toForm(text))).toEqual(text);
    const typed = { ...toForm(text), title: "  T  ", sections: [{ id: "a", heading: " H ", body: "One.\n  \nTwo.\n\n\n" }] };
    expect(fromForm(typed)).toEqual(text);
  });
});

describe("POST /api/v1/admin/policies with fromDraft", () => {
  const publish = (body: unknown) =>
    policiesRoute.POST(new Request("https://x.test/api/v1/admin/policies", { method: "POST", headers: headers(), body: JSON.stringify(body) }));

  it("publishes the draft text, keeps the built-in pending marks, removes the draft", async () => {
    await call(draftRoute.PUT, "PUT", { policyType: "terms", locale: "en", text: textFrom("Published from draft"), reason: "counsel approved" });
    const res = await publish({ policyType: "terms", locale: "en", version: "2026-12-draft", reason: "counsel approved text", fromDraft: true });
    expect(res.status, await res.clone().text()).toBe(201);
    expect(drafts()).toHaveLength(0);
    const live = await resolvePolicy("terms", "en", { preview: true });
    expect(live?.title).toBe("Published from draft");
    expect(live?.sections[0].heading).toBe("Edited heading");
    expect(live?.sections.map((s) => s.pending)).toEqual(base().sections.map((s) => s.pending));
    const pub = audit().find((a) => a.action === "policies:publish");
    expect(JSON.parse(pub!.afterJson!).fromDraft).toMatch(/^[a-p]{16}$/);
  });

  it("no saved draft: 409; fromDraft with content: 422; nothing published", async () => {
    expect((await publish({ policyType: "terms", locale: "en", version: "v-none", reason: "counsel approved text", fromDraft: true })).status).toBe(409);
    expect((await publish({ policyType: "terms", locale: "en", version: "v-both", reason: "counsel approved text", fromDraft: true, content: { title: "x" } })).status).toBe(422);
    expect(store.tables.policy_publications).toHaveLength(0);
  });
});
