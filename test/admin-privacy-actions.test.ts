// R13a: staff change a privacy request from the admin screen. PATCH is an audited
// write: the entry (target, before, after) comes first; no entry, no change; a lost
// race is a 409 with a failed entry; the state machine and the identity gate still
// hold; the note text never goes into the audit log.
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

import * as privacyRoute from "@/app/api/v1/admin/privacy-requests/route";
import * as privacyLib from "@/lib/api/privacy-requests";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { nextStatuses } from "@/lib/privacy-workflow";
import { workChanges, type PrivacyRow } from "@/components/admin/admin-privacy";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
const TOKEN = "s".repeat(48); // test-only value
let ip = 0;
const headers = () => ({ "x-admin-token": TOKEN, "X-Real-IP": `10.96.0.${(++ip % 250) + 1}`, "Content-Type": "application/json" });
const patch = (body: unknown) =>
  privacyRoute.PATCH(new Request("https://x.test/api/v1/admin/privacy-requests", { method: "PATCH", headers: headers(), body: JSON.stringify(body) }));
const row = () => store.tables.privacy_requests[0] as { status: string; identityVerified: boolean; assignedTo: string | null; staffNote: string | null };
const audit = () => store.tables.admin_audit as { action: string; result: string; targetId: string; beforeJson: string; afterJson: string }[];
const writes = () => audit().filter((a) => a.action === "privacy_requests:answer" && a.targetId === "PRQ-AB12CD");
const NOTE = "called back, waiting for ID scan";

beforeEach(() => {
  resetRateLimits();
  ENV.USAM_ADMIN_TOKEN = TOKEN;
  ENV.USAM_AUDIT_HMAC_KEY = "k".repeat(40);
  store.tables = {
    ...store.tables,
    admin_audit: [],
    privacy_requests: [
      { id: 1, reference: "PRQ-AB12CD", createdAt: "2026-12-01 10:00:00", requestType: "deletion", status: "received", identityVerified: false, name: "P", email: "p@example.org", relatedReference: null, locale: "en", message: "delete me", userId: null, staffNote: null, assignedTo: null, updatedAt: null },
    ],
  };
});
afterAll(() => {
  delete ENV.USAM_AUDIT_HMAC_KEY;
  vi.restoreAllMocks();
});

describe("PATCH /api/v1/admin/privacy-requests (audited)", () => {
  it("moves the status and writes one entry with before and after", async () => {
    const res = await patch({ reference: "PRQ-AB12CD", status: "in_review", assignedTo: "Amal" });
    expect(res.status, await res.clone().text()).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(row()).toMatchObject({ status: "in_review", assignedTo: "Amal" });
    expect(writes()).toHaveLength(1);
    expect(writes()[0].result).toBe("success");
    expect(JSON.parse(writes()[0].beforeJson)).toMatchObject({ status: "received", assignedTo: null });
    expect(JSON.parse(writes()[0].afterJson)).toMatchObject({ status: "in_review", assignedTo: "Amal" });
  });

  it("the note is saved but its text never reaches the audit log", async () => {
    expect((await patch({ reference: "PRQ-AB12CD", staffNote: NOTE })).status).toBe(200);
    expect(row().staffNote).toBe(NOTE);
    const text = JSON.stringify(audit());
    expect(text).not.toContain("called back");
    expect(JSON.parse(writes()[0].afterJson)).toMatchObject({ noteSet: true });
  });

  it("identity gate: a deletion cannot be actioned unverified (422, nothing written)", async () => {
    await patch({ reference: "PRQ-AB12CD", status: "in_review" });
    const before = writes().length;
    expect((await patch({ reference: "PRQ-AB12CD", status: "action_in_progress" })).status).toBe(422);
    expect(row().status).toBe("in_review");
    expect(writes()).toHaveLength(before);
    expect((await patch({ reference: "PRQ-AB12CD", status: "action_in_progress", identityVerified: true })).status).toBe(200);
    expect(row()).toMatchObject({ status: "action_in_progress", identityVerified: true });
  });

  it("identity check cannot be removed once the request is being actioned", async () => {
    await patch({ reference: "PRQ-AB12CD", status: "in_review", identityVerified: true });
    await patch({ reference: "PRQ-AB12CD", status: "action_in_progress" });
    expect((await patch({ reference: "PRQ-AB12CD", identityVerified: false })).status).toBe(422);
    expect(row().identityVerified).toBe(true);
  });

  it("a skipped or backward move is a 409; terminal states stay put", async () => {
    expect((await patch({ reference: "PRQ-AB12CD", status: "completed" })).status).toBe(409);
    await patch({ reference: "PRQ-AB12CD", status: "rejected" });
    expect((await patch({ reference: "PRQ-AB12CD", status: "in_review" })).status).toBe(409);
    expect(row().status).toBe("rejected");
  });

  it("nothing changes: 200 changed=false and no entry", async () => {
    const res = await patch({ reference: "PRQ-AB12CD", status: "received", assignedTo: null });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { changed: boolean } }).data.changed).toBe(false);
    expect(writes()).toHaveLength(0);
  });

  it("no audit key: refused before acting", async () => {
    delete ENV.USAM_AUDIT_HMAC_KEY;
    expect((await patch({ reference: "PRQ-AB12CD", status: "in_review" })).status).toBe(503);
    expect(row().status).toBe("received");
  });

  it("lost race: 409 and a failed entry", async () => {
    const spy = vi.spyOn(privacyLib, "applyPrivacyUpdate").mockResolvedValueOnce({ ok: true, changed: false });
    const res = await patch({ reference: "PRQ-AB12CD", status: "in_review" });
    spy.mockRestore();
    expect(res.status).toBe(409);
    expect(writes().map((w) => w.result)).toEqual(["success", "failed"]);
  });

  it("the apply step only writes when the status is still the read one", async () => {
    expect(await privacyLib.applyPrivacyUpdate("PRQ-AB12CD", "in_review", { status: "rejected" })).toEqual({ ok: true, changed: false });
    expect(row().status).toBe("received");
  });

  it("unknown request 404, bad input 422, bad JSON 400, no credentials 401", async () => {
    expect((await patch({ reference: "PRQ-ZZ99ZZ", status: "in_review" })).status).toBe(404);
    expect((await patch({ reference: "PRQ-AB12CD", status: "done" })).status).toBe(422);
    const bad = await privacyRoute.PATCH(new Request("https://x.test/api/v1/admin/privacy-requests", { method: "PATCH", headers: headers(), body: "{" }));
    expect(bad.status).toBe(400);
    const anon = await privacyRoute.PATCH(new Request("https://x.test/api/v1/admin/privacy-requests", { method: "PATCH", headers: { "X-Real-IP": "10.96.9.9" }, body: JSON.stringify({ reference: "PRQ-AB12CD", status: "in_review" }) }));
    expect(anon.status).toBe(401);
    expect(row().status).toBe("received");
  });

  it("the list never returns the assignee or the note (judges, PR #44)", async () => {
    await patch({ reference: "PRQ-AB12CD", assignedTo: "Amal Private", staffNote: NOTE });
    const res = await privacyRoute.GET(new Request("https://x.test/api/v1/admin/privacy-requests", { headers: headers() }));
    const text = await res.text();
    expect(text).not.toContain("Amal Private");
    expect(text).not.toContain("called back");
  });
});

describe("screen helpers", () => {
  const base: PrivacyRow = { id: 1, reference: "PRQ-1", createdAt: "", requestType: "deletion", status: "in_review", identityVerified: 0, name: "", email: "", relatedReference: null, locale: "en", message: null };

  it("nextStatuses hides fulfilment moves for an unverified sensitive request", () => {
    expect(nextStatuses("in_review", "deletion", false)).toEqual(["rejected"]);
    expect(nextStatuses("in_review", "deletion", true)).toEqual(["action_in_progress", "completed", "rejected"]);
    expect(nextStatuses("in_review", "objection", false)).toEqual(["action_in_progress", "completed", "rejected"]);
    expect(nextStatuses("completed", "deletion", true)).toEqual([]);
  });

  it("workChanges sends only what changed, or nothing", () => {
    expect(workChanges(base, { status: "", verified: false, assignedTo: "", note: "" })).toBeNull();
    expect(workChanges(base, { status: "rejected", verified: false, assignedTo: " Amal ", note: "" })).toEqual({ reference: "PRQ-1", status: "rejected", assignedTo: "Amal" });
    expect(workChanges(base, { status: "", verified: true, assignedTo: "", note: "" })).toEqual({ reference: "PRQ-1", identityVerified: true });
    expect(workChanges(base, { status: "", verified: false, assignedTo: "", note: " new note " })).toEqual({ reference: "PRQ-1", staffNote: "new note" });
  });
});
