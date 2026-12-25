// Exchange rates, on the server only. The browser never calls the provider, and no public answer returns a rate.
// Rates: Exchange Rate API (open access). Its terms ask for a visible link and do not allow passing the data on.
// To use a bank or a paid source, change fetchProvider() only.
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { fxRates } from "@/db/schema";
import { CONVERTED_CURRENCIES } from "./regions";
import type { Rates } from "./view";

export const FX_SOURCE = "open.er-api.com";
export const FX_LINK = { href: "https://www.exchangerate-api.com", label: "Rates By Exchange Rate API" };
const URL_ = "https://open.er-api.com/v6/latest/USD";
const HOUR = 3_600_000;
export const REFRESH_AFTER_MS = 20 * HOUR;
/** Older than this, the price shows in USD only. */
export const STALE_MS = 72 * HOUR;
const RETRY_MS = HOUR;
const TIMEOUT_MS = 3000;
const MAX_MOVE = 0.2;
export const INFO_EGP = "info:EGP";
const PENDING = "pending:";

export type FxRow = { currency: string; perUsd: number; source: string; fetchedAt: string };
let busy: Promise<boolean> | null = null;
let failedAt = 0;
export function resetFxState(): void { busy = null; failedAt = 0; }

async function readRows(): Promise<FxRow[] | null> {
  try { return await getDb().select().from(fxRates); } catch { return null; }
}

/** A full set of positive rates with USD as the base, or null. */
async function fetchProvider(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch(URL_, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const j = (await res.json()) as { result?: string; base_code?: string; rates?: Record<string, unknown> };
    if (j.result !== "success" || j.base_code !== "USD" || !j.rates) return null;
    const list = Object.entries(j.rates);
    if (!list.length || list.some(([, v]) => typeof v !== "number" || !Number.isFinite(v) || v <= 0)) return null;
    return j.rates as Record<string, number>;
  } catch {
    return null;
  }
}

async function refresh(now: number): Promise<boolean> {
  const rates = await fetchProvider();
  const old = rates ? await readRows() : null;
  if (!rates || !old) { failedAt = now; return false; }
  const by = new Map(old.map((r) => [r.currency, r]));
  const fetchedAt = new Date(now).toISOString();
  const rows: FxRow[] = [];
  const settled: string[] = [];
  for (const c of CONVERTED_CURRENCIES) {
    const last = by.get(c);
    const perUsd = rates[c];
    if (!perUsd || last?.source === "manual") continue;
    // A very large move is kept aside for staff; the last good rate stays until it is 72 hours old.
    const wild = last && Math.abs(perUsd / last.perUsd - 1) > MAX_MOVE;
    rows.push({ currency: wild ? PENDING + c : c, perUsd, source: FX_SOURCE, fetchedAt });
    if (!wild && by.has(PENDING + c)) settled.push(PENDING + c);
  }
  if (rates.EGP) rows.push({ currency: INFO_EGP, perUsd: rates.EGP, source: FX_SOURCE, fetchedAt });
  const ok = await write(rows, settled);
  failedAt = ok ? 0 : now;
  return ok;
}

async function write(rows: FxRow[], remove: string[] = []): Promise<boolean> {
  try {
    const db = getDb();
    const items = [
      ...rows.map((r) => db.insert(fxRates).values(r).onConflictDoUpdate({ target: fxRates.currency, set: { perUsd: r.perUsd, source: r.source, fetchedAt: r.fetchedAt } })),
      ...remove.map((c) => db.delete(fxRates).where(eq(fxRates.currency, c))),
    ];
    if (items.length) await db.batch(items as never);
    return true;
  } catch {
    return false;
  }
}

/** One refresh at a time. After a failure the next automatic try waits an hour; staff can force one. */
export function refreshRates(now = Date.now(), force = false): Promise<boolean> {
  if (busy) return busy;
  if (!force && failedAt && now - failedAt < RETRY_MS) return Promise.resolve(false);
  busy = refresh(now).finally(() => { busy = null; });
  return busy;
}

const usable = (r: FxRow, now: number) => r.source === "manual" || now - Date.parse(r.fetchedAt) < STALE_MS;
const newestAuto = (rows: FxRow[]) => Math.max(0, ...rows.filter((r) => r.source !== "manual" && !r.currency.startsWith(PENDING)).map((r) => Date.parse(r.fetchedAt)));

/** Rates good enough to show a price. A currency that is missing or old is left out, so its price shows in USD. */
export async function getRates(now = Date.now()): Promise<Rates> {
  let rows = await readRows();
  if (!rows) return new Map();
  if (now - newestAuto(rows) > REFRESH_AFTER_MS && (await refreshRates(now))) rows = (await readRows()) ?? rows;
  return new Map(rows.filter((r) => CONVERTED_CURRENCIES.includes(r.currency) && usable(r, now)).map((r) => [r.currency, r.perUsd]));
}

export type FxStatus = { fresh: boolean; updatedAt: string | null; source: string; count: number; manual: FxRow[]; attention: { currency: string; now: number | null; offered: number }[]; egpInfo: number | null };
/** For the admin only. */
export async function fxStatus(now = Date.now()): Promise<FxStatus | null> {
  const rows = await readRows();
  if (!rows) return null;
  const newest = newestAuto(rows);
  const rate = (c: string) => rows.find((r) => r.currency === c)?.perUsd ?? null;
  return {
    fresh: now - newest < STALE_MS, updatedAt: newest ? new Date(newest).toISOString() : null, source: FX_SOURCE,
    count: rows.filter((r) => CONVERTED_CURRENCIES.includes(r.currency) && usable(r, now)).length,
    manual: rows.filter((r) => r.source === "manual"),
    attention: rows.filter((r) => r.currency.startsWith(PENDING)).map((r) => { const currency = r.currency.slice(PENDING.length); return { currency, now: rate(currency), offered: r.perUsd }; }),
    egpInfo: rate(INFO_EGP),
  };
}

/** A manual rate stays until staff turn the currency back to automatic. */
export const setManualRate = (currency: string, perUsd: number, now = Date.now()): Promise<boolean> =>
  write([{ currency, perUsd, source: "manual", fetchedAt: new Date(now).toISOString() }], [PENDING + currency]);

/** Back to automatic: the row is removed, so the next refresh accepts the provider rate as it is. */
export async function setAutomaticRate(currency: string, now = Date.now()): Promise<boolean> {
  return (await write([], [currency, PENDING + currency])) && ((await refreshRates(now, true)) || true);
}
