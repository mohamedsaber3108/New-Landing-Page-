// A minimal in-memory stand-in for the Drizzle-D1 database used by the lead and
// idempotency logic. It implements ONLY the method chains those modules call,
// but with faithful semantics for the parts the tests care about:
//
//   - insert(table).values(row).onConflictDoNothing().returning(cols)
//       honors the composite primary key / unique index: a duplicate key
//       affects zero rows and returns [], exactly like SQLite.
//   - insert(table).values(row)        (no returning)
//   - select(cols?).from(table).where(pred).orderBy().limit(n), and .groupBy(...cols) with sql`count(*)`
//   - update(table).set(patch).where(pred)
//   - transaction(cb)                  runs cb against the same store
//
// Drizzle's `eq` / `and` return opaque descriptors; we interpret the ones our
// code builds. This is enough to test idempotency races, replay, body-mismatch
// conflicts, and the lead+outbox transactional write without native modules.

import { adminAudit, content_feedback, consentEvents, enquiries, idempotencyKeys, outboxEvents, policyDrafts, siteFlags, contentEntries, contentVersions, leadNotes, pricingCatalogue, pricingVersions, fxRates, usageDays, policyPublications, privacyRequests, staffBackupCodes, staffInvites, staffSessions, staffUsers } from "@/db/schema";

type Row = Record<string, unknown>;

// --- predicate descriptors (shadow drizzle's eq/and/lt just enough) ---------
type Pred =
  | { kind: "eq"; col: ColRef; value: unknown }
  | { kind: "ne"; col: ColRef; value: unknown }
  | { kind: "lt"; col: ColRef; value: unknown }
  | { kind: "lte"; col: ColRef; value: unknown }
  | { kind: "isNull"; col: ColRef }
  | { kind: "gte"; col: ColRef; value: unknown }
  | { kind: "and"; parts: Pred[] }
  | { kind: "or"; parts: Pred[] }
  | { kind: "exists"; q: unknown }
  | { kind: "not"; part: Pred };
type ColRef = { _table: string; _name: string };

function colName(col: unknown): { table: string; name: string } {
  ensureRegistry();
  // Map a drizzle column object to {table,name} by identity.
  const ref = COLUMN_REGISTRY.get(col as object);
  if (!ref) throw new Error("Unknown column in predicate");
  return ref;
}

// Build a registry mapping each real drizzle column object -> {table,name}.
// Built lazily so importing this module never races with vi.mock hoisting.
const COLUMN_REGISTRY = new Map<object, { table: string; name: string }>();
let registryBuilt = false;
function ensureRegistry() {
  if (registryBuilt) return;
  const register = (table: string, cols: Record<string, unknown>) => {
    for (const [name, col] of Object.entries(cols)) {
      if (col && typeof col === "object") COLUMN_REGISTRY.set(col as object, { table, name });
    }
  };
  register("enquiries", enquiries as unknown as Record<string, unknown>);
  register("idempotency_keys", idempotencyKeys as unknown as Record<string, unknown>);
  register("outbox_events", outboxEvents as unknown as Record<string, unknown>);
  register("consent_events", consentEvents as unknown as Record<string, unknown>);
  register("policy_publications", policyPublications as unknown as Record<string, unknown>);
  register("privacy_requests", privacyRequests as unknown as Record<string, unknown>);
  register("staff_users", staffUsers as unknown as Record<string, unknown>);
  register("staff_sessions", staffSessions as unknown as Record<string, unknown>);
  register("staff_backup_codes", staffBackupCodes as unknown as Record<string, unknown>);
  register("staff_invites", staffInvites as unknown as Record<string, unknown>);
  register("admin_audit", adminAudit as unknown as Record<string, unknown>);
  register("policy_drafts", policyDrafts as unknown as Record<string, unknown>);
  register("site_flags", siteFlags as unknown as Record<string, unknown>);
  register("content_entries", contentEntries as unknown as Record<string, unknown>);
  register("content_versions", contentVersions as unknown as Record<string, unknown>);
  register("pricing_catalogue", pricingCatalogue as unknown as Record<string, unknown>);
  register("pricing_versions", pricingVersions as unknown as Record<string, unknown>);
  register("fx_rates", fxRates as unknown as Record<string, unknown>);
  register("lead_notes", leadNotes as unknown as Record<string, unknown>);
  register("content_feedback", content_feedback as unknown as Record<string, unknown>);
  register("usage_days", usageDays as unknown as Record<string, unknown>);
  registryBuilt = true;
}

// Column name used in the JS row (drizzle select returns the JS key, but our
// code inserts using JS keys too). We map drizzle column -> JS property name by
// reading the registry name, which matches the schema's JS key.

export const eqFake = (col: unknown, value: unknown): Pred => ({ kind: "eq", col: col as ColRef, value });
export const andFake = (...parts: Pred[]): Pred => ({ kind: "and", parts });

function tableKey(table: unknown): string {
  if (table === enquiries) return "enquiries";
  if (table === idempotencyKeys) return "idempotency_keys";
  if (table === outboxEvents) return "outbox_events";
  if (table === consentEvents) return "consent_events";
  if (table === policyPublications) return "policy_publications";
  if (table === privacyRequests) return "privacy_requests";
  if (table === staffUsers) return "staff_users";
  if (table === staffSessions) return "staff_sessions";
  if (table === staffBackupCodes) return "staff_backup_codes";
  if (table === staffInvites) return "staff_invites";
  if (table === adminAudit) return "admin_audit";
  if (table === policyDrafts) return "policy_drafts";
  if (table === siteFlags) return "site_flags";
  if (table === contentEntries) return "content_entries";
  if (table === contentVersions) return "content_versions";
  if (table === pricingCatalogue) return "pricing_catalogue";
  if (table === pricingVersions) return "pricing_versions";
  if (table === fxRates) return "fx_rates";
  if (table === leadNotes) return "lead_notes";
  if (table === content_feedback) return "content_feedback";
  if (table === usageDays) return "usage_days";
  throw new Error("Unknown table");
}

// Unique-key extractor per table (the constraint that makes inserts race-safe).
function uniqueKey(table: string, row: Row): string | null {
  if (table === "idempotency_keys") return `${row.scope}\u0000${row.actor}\u0000${row.key}`;
  // Waitlist rows: the partial unique index on (lower(trim(email)), product) (migration 0009).
  if (table === "enquiries" && row.kind === "waitlist") return `wl:${String(row.email ?? "").trim().toLowerCase()}\u0000${row.product}`;
  if (table === "enquiries") return row.reference != null ? `ref:${row.reference}` : null;
  if (table === "outbox_events") return row.eventId != null ? `evt:${row.eventId}` : null;
  if (table === "privacy_requests") return row.reference != null ? `prq:${row.reference}` : null;
  if (table === "staff_users") return row.email != null ? `email:${row.email}` : null;
  if (table === "staff_sessions") return row.id != null ? `sid:${row.id}` : null;
  if (table === "staff_invites") return row.tokenHash != null ? `tok:${row.tokenHash}` : null;
  // The chain guard: prev_hash is UNIQUE (migration 0007).
  if (table === "admin_audit") return row.prevHash != null ? `prev:${row.prevHash}` : null;
  return null;
}

export class FakeStore {
  tables: Record<string, Row[]> = { enquiries: [], idempotency_keys: [], outbox_events: [], consent_events: [], policy_publications: [], privacy_requests: [], staff_users: [], staff_sessions: [], staff_backup_codes: [], staff_invites: [], admin_audit: [], policy_drafts: [], site_flags: [], content_entries: [], content_versions: [], lead_notes: [], usage_days: [] };
  private seq: Record<string, number> = { enquiries: 0, outbox_events: 0, consent_events: 0, policy_publications: 0, privacy_requests: 0, staff_users: 0, staff_backup_codes: 0, staff_invites: 0, admin_audit: 0 };

  private matches(table: string, row: Row, pred: Pred): boolean {
    if (pred.kind === "and") return pred.parts.every((p) => this.matches(table, row, p));
    if (pred.kind === "or") return pred.parts.some((p) => this.matches(table, row, p));
    if (pred.kind === "not") return !this.matches(table, row, pred.part);
    if (pred.kind === "exists") {
      // The sub-select builder is thenable and answers synchronously.
      let found: unknown[] = [];
      (pred.q as PromiseLike<unknown[]>).then((r) => { found = r; });
      return found.length > 0;
    }
    const { name } = colName(pred.col);
    if (pred.kind === "isNull") return row[name] == null;
    if (pred.kind === "ne") return row[name] !== pred.value;
    if (pred.kind === "gte") return String(row[name]) >= String(pred.value);
    if (pred.kind === "lt") return (row[name] as number) < (pred.value as number);
    // Same as SQLite text comparison for ISO timestamps.
    if (pred.kind === "lte") return String(row[name]) <= String(pred.value);
    return row[name] === pred.value;
  }

  private insertRow(table: string, values: Row): Row | null {
    // Tests that reset `tables` with an older list still get the newer tables.
    this.tables[table] ??= [];
    this.seq[table] ??= 0;
    const key = uniqueKey(table, values);
    if (key) {
      const existing = this.tables[table].some((r) => uniqueKey(table, r) === key);
      if (existing) return null; // unique violation -> onConflictDoNothing
    }
    const row: Row = { ...values };
    if (
      table === "enquiries" ||
      table === "outbox_events" ||
      table === "consent_events" ||
      table === "policy_publications" ||
      table === "privacy_requests" ||
      table === "staff_users" ||
      table === "staff_backup_codes" ||
      table === "staff_invites" ||
      table === "admin_audit" ||
      table === "content_versions" ||
      table === "lead_notes"
    ) {
      if (row.id == null) row.id = ++this.seq[table];
    }
    if (row.createdAt == null) row.createdAt = new Date().toISOString();
    if (table === "outbox_events") {
      // Mirror the schema column defaults.
      row.attempts ??= 0;
      row.nextAttemptAt ??= row.createdAt;
    }
    this.tables[table].push(row);
    return row;
  }

  // Query-builder surface used by the code under test.
  insert(table: unknown) {
    const t = tableKey(table);
    const insertRow = (values: Row) => this.insertRow(t, values);
    const sourceRows = (src: string, p: Pred) => (this.tables[src] ?? []).filter((r) => this.matches(src, r, p));
    return {
      // insert(...).select(qb => qb.select(cols).from(table).where(pred)): lazy, one row per
      // matching source row, no conflict clause (a unique clash rejects, like D1). Each col is
      // a mocked sql`${value}` carrying vals.
      select(build: (qb: unknown) => { cols: Record<string, { vals?: unknown[] }>; table: unknown; pred: Pred }) {
        let done: Promise<void> | null = null;
        const run = () =>
          (done ??= (async () => {
            const q = build({
              select: (cols: Record<string, { vals?: unknown[] }>) => ({
                from: (table: unknown) => ({ where: (pred: Pred) => ({ cols, table, pred }) }),
              }),
            });
            const n = sourceRows(tableKey(q.table), q.pred).length;
            for (let i = 0; i < n; i++) {
              const values: Row = {};
              for (const [k, c] of Object.entries(q.cols)) values[k] = c.vals?.[0] ?? null;
              if (!insertRow(values)) throw new Error("UNIQUE constraint failed");
            }
          })());
        return { then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => run().then(res, rej) };
      },
      values(values: Row) {
        let conflictDoNothing = false;
        const chain = {
          onConflictDoNothing() {
            conflictDoNothing = true;
            return chain;
          },
          // Only the plans tables use it; they are tested on a real SQLite (test/pricing-sql.test.ts).
          onConflictDoUpdate() {
            conflictDoNothing = true;
            return chain;
          },
          returning(_cols?: unknown) {
            const row = insertRow(values);
            if (row) return Promise.resolve([{ ...row }]);
            if (conflictDoNothing) return Promise.resolve([]);
            return Promise.reject(new Error("UNIQUE constraint failed"));
          },
          then(resolve: (v: unknown) => void, reject: (e: unknown) => void) {
            // Awaited without returning(): perform the insert now.
            const row = insertRow(values);
            if (!row && !conflictDoNothing) return reject(new Error("UNIQUE constraint failed"));
            return resolve(undefined);
          },
        };
        return chain;
      },
    };
  }

  select(cols?: Record<string, unknown>) {
    // Arrow helpers keep `this` (the store) without aliasing it; tables are
    // read lazily because transaction rollback swaps `this.tables`.
    const rowsOf = (t: string) => this.tables[t] ?? [];
    const matches = (t: string, r: Row, p: Pred) => this.matches(t, r, p);
    return {
      from(table: unknown) {
        const t = tableKey(table);
        let pred: Pred | null = null;
        let lim = Infinity;
        let newestFirst = false;
        let groupCols: unknown[] | null = null;
        const builder = {
          where(p: Pred) {
            pred = p;
            return builder;
          },
          // groupBy(...cols) with a sql`count(*)` column: one row per group.
          groupBy(...gcols: unknown[]) {
            groupCols = gcols;
            return builder;
          },
          orderBy() {
            // Only admin_audit is ordered here: lib/api/audit.ts always reads
            // it newest first (desc id). Other tables keep insertion order.
            newestFirst = t === "admin_audit" || t === "content_versions" || t === "lead_notes";
            return builder;
          },
          limit(n: number) {
            lim = n;
            return result();
          },
          then(resolve: (v: unknown) => void) {
            return resolve(result());
          },
        };
        function result() {
          let rows = rowsOf(t).filter((r) => (pred ? matches(t, r, pred) : true));
          if (newestFirst) rows = [...rows].sort((a, b) => (b.id as number) - (a.id as number));
          rows = rows.slice(0, lim);
          if (groupCols && cols) {
            const isCount = (c: unknown) => /count\(\*\)/.test(String((c as { _sql?: string } | null)?._sql ?? ""));
            const groups = new Map<string, Row>();
            for (const r of rows) {
              const keyVals = (groupCols as unknown[]).map((g) => r[colName(g).name]);
              const key = JSON.stringify(keyVals);
              let out = groups.get(key);
              if (!out) {
                out = {};
                for (const [alias, col] of Object.entries(cols)) out[alias] = isCount(col) ? 0 : r[colName(col).name];
                groups.set(key, out);
              }
              for (const [alias, col] of Object.entries(cols)) if (isCount(col)) (out[alias] as number) += 1;
            }
            return [...groups.values()];
          }
          // count(): drizzle-orm count() mocked as { kind: "count" } returns one row.
          if (cols && Object.values(cols).some((c) => (c as { kind?: string } | null)?.kind === "count")) {
            const out: Row = {};
            for (const [alias, col] of Object.entries(cols)) if ((col as { kind?: string }).kind === "count") out[alias] = rows.length;
            return [out];
          }
          if (cols) {
            return rows.map((r) => {
              const out: Row = {};
              for (const [alias, col] of Object.entries(cols)) {
                const { name } = colName(col);
                out[alias] = r[name];
              }
              return out;
            });
          }
          return rows.map((r) => ({ ...r }));
        }
        return builder;
      },
    };
  }

  update(table: unknown) {
    const t = tableKey(table);
    const rowsOf = () => this.tables[t] ?? [];
    const matches = (r: Row, p: Pred) => this.matches(t, r, p);
    return {
      set(patch: Row) {
        return {
          where(pred: Pred) {
            // Lazy and run once: awaiting it, or .returning(), runs it; a statement
            // given to batch() therefore runs inside the batch and rolls back with it.
            let updated: Row[] | null = null;
            const run = (): Row[] => {
              if (!updated) {
                updated = [];
                for (const row of rowsOf()) {
                  if (matches(row, pred)) {
                    Object.assign(row, patch);
                    updated.push(row);
                  }
                }
              }
              return updated;
            };
            const project = (cols?: Record<string, unknown>) =>
              run().map((r) => {
                if (!cols) return { ...r };
                const out: Row = {};
                for (const [alias, col] of Object.entries(cols)) out[alias] = r[colName(col).name];
                return out;
              });
            const result = {
              returning(cols?: Record<string, unknown>) {
                const p = () => Promise.resolve().then(() => project(cols));
                return {
                  then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => p().then(res, rej),
                  catch: (rej: (e: unknown) => unknown) => p().catch(rej),
                };
              },
              then(resolve: (v: unknown) => void, reject?: (e: unknown) => void) {
                try {
                  run();
                } catch (e) {
                  return reject?.(e);
                }
                return resolve(undefined);
              },
            };
            return result;
          },
        };
      },
    };
  }

  /** `db.delete(table).where(pred)`: removes the matching rows when awaited (R13c). */
  delete(table: unknown) {
    const t = tableKey(table);
    const matches = (r: Row, p: Pred) => this.matches(t, r, p);
    return {
      where: (pred: Pred) => ({
        then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => {
          try {
            this.tables[t] = (this.tables[t] ?? []).filter((row) => !matches(row, pred));
          } catch (e) {
            return reject?.(e);
          }
          return resolve(undefined);
        },
      }),
    };
  }

  /**
   * Mimic D1/Drizzle `db.batch([...])`: execute each prepared statement in
   * order, atomically from the caller's perspective. The statements here are
   * the thenable chains returned by insert().values(); awaiting each runs it.
   * On any failure, roll back to the pre-batch snapshot.
   */
  async batch(statements: Array<PromiseLike<unknown>>): Promise<unknown[]> {
    const snapshot = structuredClone(this.tables);
    const snapSeq = { ...this.seq };
    try {
      const results: unknown[] = [];
      for (const stmt of statements) results.push(await stmt);
      return results;
    } catch (e) {
      this.tables = snapshot;
      this.seq = snapSeq;
      throw e;
    }
  }

  async transaction<T>(cb: (tx: FakeStore) => Promise<T>): Promise<T> {
    // Snapshot for rollback on throw (good enough for our single-writer tests).
    const snapshot = structuredClone(this.tables);
    const snapSeq = { ...this.seq };
    try {
      return await cb(this);
    } catch (e) {
      this.tables = snapshot;
      this.seq = snapSeq;
      throw e;
    }
  }
}
