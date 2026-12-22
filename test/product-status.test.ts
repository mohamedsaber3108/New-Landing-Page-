// Live product status: real checks, 5 s timeout, no cookies, cached for 5 minutes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkProducts, getProductStatus, productHomeUrl, resetProductStatusCache, STATUS_TIMEOUT_MS, STATUS_TTL_MS } from "@/lib/status/product-status";
import * as route from "@/app/api/v1/status/route";

const okFetch = () => vi.fn(async () => new Response("ok", { status: 200 }));

beforeEach(() => resetProductStatusCache());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("product status checks", () => {
  it("asks for each product's home page with GET and no cookies", async () => {
    const f = okFetch();
    const s = await checkProducts(f as never);
    expect(f).toHaveBeenCalledTimes(6);
    const urls = f.mock.calls.map((c) => (c as unknown as [string, RequestInit])[0]).sort();
    expect(urls).toEqual([
      "https://communities.usamif.com/",
      "https://edu.usamif.com/",
      "https://freelancing-platform.usamif.com/",
      "https://jobs.usamif.com/",
      "https://kids.usamif.com/",
      "https://languages.usamif.com/",
    ]);
    for (const c of f.mock.calls) {
      const init = (c as unknown as [string, RequestInit])[1];
      expect(init.method).toBe("GET");
      expect(init.credentials).toBe("omit");
      expect(JSON.stringify(init.headers)).not.toMatch(/cookie|authorization/i);
    }
    expect(s.overall).toBe("operational");
    expect(s.components.every((c) => c.state === "operational")).toBe(true);
  });

  it("marks a product as having trouble on an error status or a network error", async () => {
    const f = vi.fn(async (url: string) => {
      if (url.includes("kids")) return new Response("x", { status: 503 });
      if (url.includes("jobs")) throw new Error("down");
      return new Response("ok", { status: 200 });
    });
    const s = await checkProducts(f as never);
    expect(s.overall).toBe("trouble");
    const by = Object.fromEntries(s.components.map((c) => [c.id, c.state]));
    expect(by.kids).toBe("trouble");
    expect(by.career).toBe("trouble");
    expect(by.education).toBe("operational");
  });

  it("gives up after 5 seconds", async () => {
    vi.useFakeTimers();
    const f = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_res, rej) => init.signal!.addEventListener("abort", () => rej(new Error("aborted")))));
    const p = checkProducts(f as never);
    await vi.advanceTimersByTimeAsync(STATUS_TIMEOUT_MS + 10);
    const s = await p;
    expect(s.components.every((c) => c.state === "trouble")).toBe(true);
  });

  it("caches for 5 minutes, then checks again", async () => {
    const f = okFetch();
    let now = 1_000_000;
    await getProductStatus(f as never, () => now);
    await getProductStatus(f as never, () => now + STATUS_TTL_MS - 1);
    expect(f).toHaveBeenCalledTimes(6);
    now += STATUS_TTL_MS + 1;
    await getProductStatus(f as never, () => now);
    expect(f).toHaveBeenCalledTimes(12);
  });

  it("concurrent callers share one round of checks", async () => {
    const f = okFetch();
    await Promise.all([getProductStatus(f as never), getProductStatus(f as never), getProductStatus(f as never)]);
    expect(f).toHaveBeenCalledTimes(6);
  });

  it("uses the origin of the pricing page", () => {
    expect(productHomeUrl("https://languages.usamif.com/#pricing")).toBe("https://languages.usamif.com/");
  });
});

describe("GET /api/v1/status", () => {
  it("returns operational or trouble per product, with no timestamps and no 'not monitored'", async () => {
    vi.stubGlobal("fetch", okFetch());
    const text = await (await route.GET()).text();
    const data = JSON.parse(text).data;
    expect(data.overall).toBe("operational");
    expect(data.components).toHaveLength(6);
    expect(text).not.toMatch(/not_monitored|monitoringEnabled|checkedAt/);
  });
});
