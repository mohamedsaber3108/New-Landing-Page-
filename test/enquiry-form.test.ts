// LM-NF-20: the enterprise/government form explains the review path before
// sending, shows the reference after, and never shows success when saving failed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EnquiryForm } from "@/components/enquiry-form";
import { newKeyBox, submitEnquiry, type FetchFn } from "@/components/enquiry-submit";
import { ATTRS, leftoverLatin } from "../e2e/arabic-rule.mjs";

const src = readFileSync("components/enquiry-form.tsx", "utf8");

function latinLeft(html: string): string[] {
  const body = html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<span lang="en">[^<]*<\/span>/g, "");
  const texts = [...body.matchAll(/>([^<>]+)</g)].map((m) => m[1]);
  const attrRe = new RegExp("\\s(?:" + ATTRS.join("|") + ")=\"([^\"]+)\"", "g");
  const attrs = [...body.matchAll(attrRe)].map((m) => m[1]);
  return [...texts, ...attrs].map((t) => t.trim()).filter((t) => t && leftoverLatin(t));
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const API_500 = { error: { code: "internal_error", message: "An unexpected error occurred." } };

function run(answers: Array<() => Response | Promise<Response>>, payloads: unknown[] = [{ a: 1 }]) {
  const box = newKeyBox();
  const keys: string[] = [];
  let i = 0;
  const fetchFn: FetchFn = async (_url, init) => {
    keys.push((init.headers as Record<string, string>)["Idempotency-Key"]);
    return answers[Math.min(i++, answers.length - 1)]();
  };
  const send = (n = 0) => submitEnquiry({ fetchFn, box, payload: payloads[Math.min(n, payloads.length - 1)], locale: "en", required: "REQ", offline: "OFFLINE" });
  return { send, keys };
}

describe("submitEnquiry: success only for 200/201 with a reference", () => {
  it.each([201, 200])("%s with a reference is success", async (status) => {
    const r = await run([() => json(status, { data: { reference: "USAM-AB12CD", status: "received", notificationStatus: "pending" } })]).send();
    expect(r).toEqual({ kind: "success", reference: "USAM-AB12CD", notificationStatus: "pending" });
  });
});

describe("submitEnquiry: every failure is an error, never success", () => {
  const cases: [string, () => Response | Promise<Response>][] = [
    ["network failure", () => { throw new TypeError("Failed to fetch"); }],
    ["500", () => json(500, API_500)],
    ["503", () => json(503, { error: { code: "dependency_unavailable", message: "Lead storage is unavailable." } })],
    ["502 with an HTML body", () => new Response("<html>Bad gateway</html>", { status: 502 })],
    ["422 validation", () => json(422, { error: { code: "validation_failed", message: "One or more fields are invalid.", fieldErrors: { message: ["too short"] } } })],
    ["409 in flight", () => json(409, { error: { code: "conflict", message: "A request with this Idempotency-Key is already being processed." } })],
    ["429", () => json(429, { error: { code: "rate_limited", message: "Too many requests." } })],
    ["201 without a reference", () => json(201, { data: { status: "received" } })],
    ["201 with an empty reference", () => json(201, { data: { reference: "" } })],
    ["201 with a body that is not JSON", () => new Response("created", { status: 201 })],
    ["201 with an empty body", () => new Response(null, { status: 201 })],
    ["204", () => new Response(null, { status: 204 })],
  ];
  it.each(cases)("%s", async (_name, answer) => {
    const r = await run([answer]).send();
    expect(r.kind).toBe("error");
    if (r.kind === "error") expect(r.message.length).toBeGreaterThan(0);
  });

  it("a network failure shows the offline text; a 422 shows the server text and field errors", async () => {
    const net = await run([() => { throw new Error("x"); }]).send();
    expect(net).toEqual({ kind: "error", message: "OFFLINE" });
    const bad = await run([() => json(422, { error: { code: "validation_failed", message: "One or more fields are invalid.", fieldErrors: { message: ["too short"] } } })]).send();
    expect(bad).toEqual({ kind: "error", message: "One or more fields are invalid.", fieldErrors: { message: ["too short"] } });
  });
});

describe("submitEnquiry: the Idempotency-Key on retry", () => {
  it("is reused after a network failure and after a 2xx answer with no reference", async () => {
    const net = run([() => { throw new Error("x"); }, () => json(201, { data: { reference: "USAM-AB12CD", notificationStatus: "pending" } })]);
    await net.send();
    expect((await net.send()).kind).toBe("success");
    expect(net.keys).toHaveLength(2);
    expect(net.keys[1]).toBe(net.keys[0]);

    const noRef = run([() => json(201, { data: {} }), () => json(201, { data: { reference: "USAM-AB12CD" } })]);
    await noRef.send();
    await noRef.send();
    expect(noRef.keys[1]).toBe(noRef.keys[0]);
  });

  it("is reused after a gateway error that is not our JSON envelope, and after a 409", async () => {
    const gw = run([() => new Response("bad gateway", { status: 502 }), () => json(409, { error: { code: "conflict", message: "in flight" } }), () => json(201, { data: { reference: "USAM-AB12CD" } })]);
    await gw.send();
    await gw.send();
    await gw.send();
    expect(new Set(gw.keys).size).toBe(1);
  });

  it("is new after our API reports a server failure (nothing was saved, the old key stays reserved)", async () => {
    const r = run([() => json(500, API_500), () => json(201, { data: { reference: "USAM-AB12CD" } })]);
    await r.send();
    await r.send();
    expect(r.keys[1]).not.toBe(r.keys[0]);
  });

  it("is new when the visitor changed the data, and the same when the data is the same", async () => {
    const r = run([() => { throw new Error("x"); }], [{ a: 1 }, { a: 1 }, { a: 2 }]);
    await r.send(0);
    await r.send(1);
    await r.send(2);
    expect(r.keys[1]).toBe(r.keys[0]);
    expect(r.keys[2]).not.toBe(r.keys[0]);
  });

  it("sends the key, the locale and the JSON body to the leads endpoint", async () => {
    const box = newKeyBox();
    let seen: { url: string; init: RequestInit } | undefined;
    await submitEnquiry({ fetchFn: async (url, init) => { seen = { url, init }; return json(201, { data: { reference: "USAM-AB12CD" } }); }, box, payload: { a: 1 }, locale: "ar", required: "r", offline: "o" });
    expect(seen?.url).toBe("/api/v1/leads");
    expect(seen?.init.method).toBe("POST");
    expect((seen?.init.headers as Record<string, string>)["Idempotency-Key"]).toBe(box.key);
    expect((seen?.init.headers as Record<string, string>)["X-USAM-Locale"]).toBe("ar");
    expect(seen?.init.body).toBe('{"a":1}');
  });
});

describe("EnquiryForm wiring (LM-NF-20)", () => {
  it("sends through submitEnquiry and keeps one key box per form", () => {
    expect(src).toContain("submitEnquiry({");
    expect(src).toContain("useRef(newKeyBox())");
    expect(src).not.toContain('fetch("/api/v1/leads"');
  });
  it("only the success state replaces the form; errors show as text above it and nothing resets it", () => {
    expect(src.match(/if \(state\.kind === "success"\)/g)).toHaveLength(1);
    expect(src).toContain('state.kind === "error" && (');
    expect(src).toContain('role="alert"');
    expect(src).not.toMatch(/\.reset\(\)/);
  });
  it("success shows the reference in bdi inside the polite live region", () => {
    expect(src).toContain('role="status" aria-live="polite"');
    expect(src).toContain("<bdi>{state.reference}</bdi>");
  });
  it("has no inline styles", () => {
    expect(src).not.toMatch(/style=\{/);
  });
});

describe("What happens next block (LM-NF-20)", () => {
  const variants = ["enterprise", "government"] as const;

  it.each(variants)("English (%s): the block sits above the submit button, no timing promised", (variant) => {
    const html = renderToStaticMarkup(createElement(EnquiryForm, { locale: "en", variant }));
    expect(html).toContain("What happens next");
    expect(html).toContain("The USAM team receives your enquiry.");
    expect(html).toContain("replies by email to the address you gave");
    expect(html).toContain("reference number shows on this page right after you send");
    expect(html.indexOf("What happens next")).toBeLessThan(html.indexOf('type="submit"'));
    expect(html).not.toMatch(/\d+\s*(?:hours?|days?|business)|within|24|48|same day|immediately/i);
    expect(html).not.toContain("style=");
  });

  it.each(variants)("Arabic (%s): Arabic block and no English left", (variant) => {
    const html = renderToStaticMarkup(createElement(EnquiryForm, { locale: "ar", variant }));
    expect(html).toContain("ماذا يحدث بعد ذلك");
    expect(html).toContain("يرد عليك الفريق عبر البريد الإلكتروني");
    expect(html).toContain("يظهر رقمك المرجعي في هذه الصفحة فور الإرسال");
    expect(html.indexOf("ماذا يحدث بعد ذلك")).toBeLessThan(html.indexOf('type="submit"'));
    expect(latinLeft(html)).toEqual([]);
  });

  it.each(variants)("the copy says no email copy is sent yet, in English and Arabic (%s)", (variant) => {
    const en = renderToStaticMarkup(createElement(EnquiryForm, { locale: "en", variant }));
    const ar = renderToStaticMarkup(createElement(EnquiryForm, { locale: "ar", variant }));
    expect(en).toContain("We do not send you a copy by email yet");
    expect(ar).toContain("لا نرسل لك نسخة بالبريد الإلكتروني حاليًا");
    // No sentence that promises a copy, a receipt or a confirmation email.
    for (const text of [en, src]) {
      expect(text).not.toMatch(/(?:will|we'll|we)\s+(?:send|email)\s+you\s+(?:a\s+)?(?:copy|confirmation|receipt)/i);
      expect(text).not.toMatch(/confirmation email|email confirmation|copy (?:has been|was|is) (?:sent|emailed)/i);
    }
    expect(src).not.toMatch(/نسخة (?:أُرسلت|ستصلك)|سنرسل لك نسخة/);
  });

  it("the success texts do not mention an email copy either", () => {
    const part = src.slice(src.indexOf("successTitle"), src.indexOf("errorTitle"));
    expect(part).not.toMatch(/copy|نسخة|confirmation email/i);
  });
});
