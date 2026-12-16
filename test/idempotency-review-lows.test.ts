// R89 lows: contact-form key rotation against the real reservation logic (FakeStore).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStore } from "./fake-db";

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ kind: "eq", col, value }),
  and: (...parts: unknown[]) => ({ kind: "and", parts }),
  desc: (c: unknown) => c,
  sql: (strings: TemplateStringsArray) => ({ _sql: strings.join("") }),
}));

import { hashBody, reserveIdempotencyKey, type Db } from "@/lib/api/idempotency";
import { newKeyBox, submitEnquiry, type FetchFn } from "@/components/enquiry-submit";

describe("contact form: new Idempotency-Key after a 409", () => {
  let store: FakeStore;
  let keysSeen: string[];
  let fetchFn: FetchFn;

  beforeEach(() => {
    store = new FakeStore();
    keysSeen = [];
    // A server stub that uses the real reservation logic and never completes the first write.
    fetchFn = async (_url, init) => {
      const headers = init.headers as Record<string, string>;
      const key = headers["Idempotency-Key"];
      keysSeen.push(key);
      const res = await reserveIdempotencyKey(store as unknown as Db, {
        key,
        scope: "POST /api/v1/leads",
        actor: "anonymous",
        requestHash: await hashBody(JSON.parse(init.body as string)),
      });
      if (res.outcome === "conflict") {
        return new Response(JSON.stringify({ error: { code: "conflict", message: res.reason } }), { status: 409 });
      }
      if (res.outcome === "replay") return new Response(res.responseBody, { status: res.responseStatus });
      const body = JSON.stringify({ data: { reference: "USAM-AAAAAA", notificationStatus: "sent" } });
      await res.complete(201, body);
      return new Response(body, { status: 201 });
    };
  });

  const send = (box: ReturnType<typeof newKeyBox>, payload: unknown) =>
    submitEnquiry({ fetchFn, box, payload, locale: "en", required: "req", offline: "offline" });

  it("a changed body gets a new key, so the send succeeds instead of body_mismatch", async () => {
    // Another request already holds key K1 with a different body.
    const box = newKeyBox();
    await reserveIdempotencyKey(store as unknown as Db, {
      key: box.key,
      scope: "POST /api/v1/leads",
      actor: "anonymous",
      requestHash: await hashBody({ name: "old" }),
    });
    const first = await send(box, { name: "edited" });
    expect(first.kind).toBe("error"); // 409 under the old key
    const second = await send(box, { name: "edited again" });
    expect(second).toMatchObject({ kind: "success", reference: "USAM-AAAAAA" });
    expect(new Set(keysSeen).size).toBe(2);
  });

  it("an unchanged retry keeps its key and still gets in_flight, a changed body rotates it", async () => {
    const box = newKeyBox();
    await reserveIdempotencyKey(store as unknown as Db, {
      key: box.key,
      scope: "POST /api/v1/leads",
      actor: "anonymous",
      requestHash: await hashBody({ name: "a" }),
    });
    expect((await send(box, { name: "a" })).kind).toBe("error");
    expect((await send(box, { name: "a" })).kind).toBe("error");
    expect(new Set(keysSeen).size).toBe(1);
    expect((await send(box, { name: "b" })).kind).toBe("success");
    expect(new Set(keysSeen).size).toBe(2);
  });
});
