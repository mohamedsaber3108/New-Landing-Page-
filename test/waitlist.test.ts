// LM-NF-10: waitlist as a lead type (kind "waitlist" on the existing enquiries table).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  lt: (col: unknown, value: unknown) => ({ kind: "lt", col, value }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));

const store = new FakeStore();
vi.mock("@/db", () => ({ getDb: () => store }));
vi.mock("@/app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));

import { POST } from "@/app/api/v1/leads/route";
import { STAFF_LIST_FIELDS, listAllLeads } from "@/lib/api/leads";
import { leadsToCsv } from "@/lib/api/leads-export";
import { resetRateLimits } from "@/lib/api/rate-limit";
import { CONTACT_ENQUIRY_KINDS, ENQUIRY_KINDS } from "@/db/schema";
import { ContactLeadForm } from "@/components/contact-lead-form";

type Json = { data?: { reference: string; status: string }; error?: { code: string; fieldErrors?: Record<string, string[]> } };

const post = (body: unknown, ip = "1.1.1.1") =>
  POST(
    new Request("https://x.test/api/v1/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": ip },
      body: JSON.stringify(body),
    }),
  );

const valid = { kind: "waitlist", email: "Person@Example.org", product: "kids", locale: "en" };

function publish(type: string, version: string) {
  for (const locale of ["en", "ar"]) {
    store.tables.policy_publications.push({
      id: store.tables.policy_publications.length + 1,
      policyType: type,
      locale,
      version,
      status: "current",
      materialChange: false,
      effectiveAt: "2026-03-01",
      content: "{}",
      publishedBy: "test",
      createdAt: new Date().toISOString(),
    });
  }
}

beforeEach(() => {
  store.tables = { enquiries: [], idempotency_keys: [], outbox_events: [], consent_events: [], policy_publications: [], privacy_requests: [] };
  resetRateLimits();
});

describe("waitlist kind (LM-NF-10)", () => {
  it("is a lead kind, but not offered on the Contact form", () => {
    expect(ENQUIRY_KINDS).toContain("waitlist");
    expect(CONTACT_ENQUIRY_KINDS).not.toContain("waitlist");
    const html = renderToStaticMarkup(createElement(ContactLeadForm, { locale: "en" }));
    expect(html).not.toContain('value="waitlist"');
  });

  it("stores one row from email + product only (201), lower-cases the email, ignores name and message", async () => {
    const res = await post({ ...valid, name: "Ignored Name", message: "Ignored message text here" });
    expect(res.status).toBe(201);
    const json = (await res.json()) as Json;
    expect(json.data?.reference).toMatch(/^USAM-WL[A-Z2-9]{10}$/);
    expect(store.tables.enquiries).toHaveLength(1);
    const row = store.tables.enquiries[0];
    expect(row.kind).toBe("waitlist");
    expect(row.product).toBe("kids");
    expect(row.email).toBe("person@example.org");
    expect(row.name).toBe("");
    expect(row.message).toBe("Waitlist: kids");
    expect(store.tables.outbox_events).toHaveLength(1);
    // Draft policies: notice presented, marketing explicitly denied (same as the other forms).
    expect(store.tables.consent_events.map((e) => e.eventType).sort()).toEqual(["marketing_consent", "privacy_notice_presented"]);
    expect(store.tables.consent_events[0].purpose).toBe("waitlist_enquiry");
  });

  it("rejects a missing or invalid email with the usual 422 validation_failed", async () => {
    for (const email of [undefined, "not-an-email"]) {
      const res = await post({ ...valid, email });
      expect(res.status).toBe(422);
      const json = (await res.json()) as Json;
      expect(json.error?.code).toBe("validation_failed");
      expect(json.error?.fieldErrors?.email).toBeDefined();
    }
    expect(store.tables.enquiries).toHaveLength(0);
  });

  it("rejects a missing or unknown product with 422", async () => {
    for (const product of [undefined, "chess"]) {
      const res = await post({ ...valid, product });
      expect(res.status).toBe(422);
      const json = (await res.json()) as Json;
      expect(json.error?.fieldErrors?.product).toBeDefined();
    }
    expect(store.tables.enquiries).toHaveLength(0);
  });

  it("is idempotent: same email + product again returns the same 201 answer and reference and keeps one row", async () => {
    const first = await post(valid);
    const second = await post({ ...valid, email: "person@example.org" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201); // same code: no leak of who is on the list
    const a = (await first.json()) as Json;
    const b = (await second.json()) as Json;
    expect(b.data?.reference).toBe(a.data?.reference);
    expect(store.tables.enquiries).toHaveLength(1);
    expect(store.tables.outbox_events).toHaveLength(1);
  });

  it("a different product or email is a new row with a different reference", async () => {
    const a = (await (await post(valid)).json()) as Json;
    const b = (await (await post({ ...valid, product: "career" })).json()) as Json;
    const c = (await (await post({ ...valid, email: "other@example.org" })).json()) as Json;
    expect(new Set([a.data?.reference, b.data?.reference, c.data?.reference]).size).toBe(3);
    expect(store.tables.enquiries).toHaveLength(3);
  });

  it("requires the acceptance once Terms are published, and records the privacy acknowledgement", async () => {
    publish("terms", "2026-03-approved-1");
    publish("privacy", "2026-03-approved-1");
    const refused = await post({ ...valid, structured: { termsPresented: true, termsAccepted: false } });
    expect(refused.status).toBe(422);
    expect(store.tables.enquiries).toHaveLength(0);

    const accepted = await post({ ...valid, structured: { termsPresented: true, termsAccepted: true, privacyAcknowledged: true } });
    expect(accepted.status).toBe(201);
    expect(store.tables.consent_events.map((e) => e.eventType).sort()).toEqual(["marketing_consent", "privacy_acknowledgement", "terms_acceptance"]);
    expect(store.tables.enquiries[0].privacyAcknowledgedAt).not.toBeNull();
    expect(store.tables.enquiries[0].privacyNoticeVersion).toBe("2026-03-approved-1");
  });

  it("uses the same rate limit as the other lead kinds: the 11th request from one IP is 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await post({ ...valid, email: `p${i}@example.org` }, "2.2.2.2")).status);
    expect(statuses.slice(0, 10).every((s) => s === 201)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("other kinds still need name and message", async () => {
    const res = await post({ kind: "general", email: "a@example.org" });
    expect(res.status).toBe(422);
    const json = (await res.json()) as Json;
    expect(json.error?.fieldErrors?.name).toBeDefined();
    expect(json.error?.fieldErrors?.message).toBeDefined();
  });
});

describe("waitlist in the admin list and CSV (LM-NF-10)", () => {
  it("kind=waitlist filters, returns only the usual staff fields, and the CSV carries the kind", async () => {
    await post(valid);
    await post({ kind: "general", name: "Example Person", email: "g@example.org", message: "A sufficiently long message." });
    const res = await listAllLeads({ kind: "waitlist", limit: 50 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.leads).toHaveLength(1);
    expect(Object.keys(res.leads[0]).sort()).toEqual([...STAFF_LIST_FIELDS].sort());
    const csv = leadsToCsv(res.leads);
    expect(csv.split("\r\n")[0]).toBe("\uFEFF" + STAFF_LIST_FIELDS.join(","));
    expect(csv).toContain(",waitlist,");
  });
});
