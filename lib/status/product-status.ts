// Live product status. The server requests each product's home page (GET, 5 second
// timeout, no cookies) and caches the answer for 5 minutes, so the six sites get at
// most one request each per 5 minutes however many visitors open /status.
// No third-party host and no new service: one fetch from the worker.
import { PRODUCT_PRICING } from "@/lib/marketing/prices";

export type ProductState = "operational" | "trouble";

export type ProductStatus = {
  overall: ProductState;
  components: { id: string; name: string; state: ProductState; checkedAt: string }[];
};

export const STATUS_TTL_MS = 5 * 60 * 1000;
export const STATUS_TIMEOUT_MS = 5000;

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Home page of a product: its origin, from the product's pricing page address. */
export function productHomeUrl(pricingUrl: string): string {
  return new URL(pricingUrl).origin + "/";
}

async function checkOne(url: string, fetcher: Fetcher): Promise<boolean> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), STATUS_TIMEOUT_MS);
  try {
    // credentials omit: no cookies are sent. redirect follow: a product may send / to its language page.
    const res = await fetcher(url, { method: "GET", redirect: "follow", credentials: "omit", signal: ctl.signal, headers: { "user-agent": "USAM-status/1" } });
    // The body is not needed; release the connection.
    try { await res.body?.cancel(); } catch { /* already closed */ }
    return res.status >= 200 && res.status < 400;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkProducts(fetcher: Fetcher = (u, i) => fetch(u, i), now: () => Date = () => new Date()): Promise<ProductStatus> {
  const checkedAt = now().toISOString();
  const results = await Promise.all(
    PRODUCT_PRICING.map(async (p) => ({
      id: p.id,
      name: p.name.en,
      state: ((await checkOne(productHomeUrl(p.url), fetcher)) ? "operational" : "trouble") as ProductState,
      checkedAt,
    })),
  );
  return { overall: results.every((r) => r.state === "operational") ? "operational" : "trouble", components: results };
}

let cache: { at: number; value: ProductStatus } | null = null;
let inflight: Promise<ProductStatus> | null = null;

/** Cached for 5 minutes. Concurrent callers share one round of checks. */
export async function getProductStatus(fetcher?: Fetcher, nowMs: () => number = () => Date.now()): Promise<ProductStatus> {
  if (cache && nowMs() - cache.at < STATUS_TTL_MS) return cache.value;
  if (inflight) return inflight;
  inflight = checkProducts(fetcher)
    .then((value) => { cache = { at: nowMs(), value }; return value; })
    .finally(() => { inflight = null; });
  return inflight;
}

/** Test helper. */
export function resetProductStatusCache(): void {
  cache = null;
  inflight = null;
}
