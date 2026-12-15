// R14a: read and change site switches (site_flags, migration 0012).
// Reading never fails the page: on any store problem the built-in defaults are used.
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { siteFlags } from "@/db/schema";
import { FLAG_KEYS, defaultFlags, isFlagKey, type FlagKey } from "@/lib/flags";
import type { ApiErrorCode } from "./envelope";
import type { Db } from "./idempotency";

export type FlagState = { key: FlagKey; enabled: boolean; stored: boolean; updatedBy: string | null; updatedAt: string | null };

/** Every listed switch with its value (stored, else default). `stored=false` means the default is in use. */
export async function readFlagStates(): Promise<{ ok: true; flags: FlagState[] } | { ok: false; flags: FlagState[] }> {
  const defaults = defaultFlags();
  const fallback = FLAG_KEYS.map((key) => ({ key, enabled: defaults[key], stored: false, updatedBy: null, updatedAt: null }));
  try {
    const db = getDb() as unknown as Db;
    const rows = (await db
      .select({ key: siteFlags.key, enabled: siteFlags.enabled, updatedBy: siteFlags.updatedBy, updatedAt: siteFlags.updatedAt })
      .from(siteFlags)) as Array<{ key: string; enabled: boolean | number; updatedBy: string | null; updatedAt: string }>;
    const byKey = new Map(rows.filter((r) => isFlagKey(r.key)).map((r) => [r.key, r]));
    return {
      ok: true,
      flags: FLAG_KEYS.map((key) => {
        const r = byKey.get(key);
        return r ? { key, enabled: Boolean(r.enabled), stored: true, updatedBy: r.updatedBy, updatedAt: r.updatedAt } : fallback.find((f) => f.key === key)!;
      }),
    };
  } catch {
    return { ok: false, flags: fallback };
  }
}

/** key -> enabled, for the public read. */
export async function readFlags(): Promise<Record<FlagKey, boolean>> {
  const r = await readFlagStates();
  return Object.fromEntries(r.flags.map((f) => [f.key, f.enabled])) as Record<FlagKey, boolean>;
}

/** Store a value. Call only after authorizeAdmin and the required audit entry. */
export async function writeFlag(key: FlagKey, enabled: boolean, updatedBy: string | null): Promise<{ ok: true } | { ok: false; error: { code: ApiErrorCode; message: string } }> {
  try {
    const db = getDb() as unknown as Db;
    const now = new Date().toISOString();
    const updated = (await db.update(siteFlags).set({ enabled, updatedBy, updatedAt: now }).where(eq(siteFlags.key, key)).returning({ id: siteFlags.id })) as Array<{ id: number }>;
    if (updated.length === 0) await db.insert(siteFlags).values({ key, enabled, updatedBy, updatedAt: now });
    return { ok: true };
  } catch {
    return { ok: false, error: { code: "dependency_unavailable", message: "Site switches store is unavailable. Apply migration 0012." } };
  }
}
