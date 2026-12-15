// R20 (PR 84 lows): only the waitlist index clash counts as a waitlist repeat, and
// the JS lookup and the SQLite index agree on non-ASCII e-mails (the e-mail is
// lower-cased once on input, so SQLite's ASCII-only lower() changes nothing).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createLeadSchema, isWaitlistDuplicate } from "@/lib/api/leads";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };

function freshDb(): DatabaseSyncType {
  const db = new DatabaseSync(":memory:");
  const dir = path.resolve(__dirname, "../drizzle");
  for (const f of readdirSync(dir).filter((x) => /^\d{4}_.*\.sql$/.test(x)).sort()) {
    for (const s of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (s.trim()) db.exec(s);
  }
  return db;
}
const insert = (db: DatabaseSyncType, ref: string, email: string) =>
  db.prepare("INSERT INTO enquiries (reference, name, email, message, kind, product) VALUES (?, '', ?, 'Waitlist: edu', 'waitlist', 'edu')").run(ref, email);
const caught = (fn: () => unknown): unknown => { try { fn(); } catch (e) { return e; } return null; };

describe("isWaitlistDuplicate", () => {
  it("true for the waitlist index clash on real SQLite, false for a reference clash", () => {
    const db = freshDb();
    insert(db, "USAM-W1", "a@example.test");
    const dupEmail = caught(() => insert(db, "USAM-W2", "a@example.test"));
    const dupRef = caught(() => insert(db, "USAM-W1", "b@example.test"));
    expect(isWaitlistDuplicate(dupEmail)).toBe(true);
    expect(isWaitlistDuplicate(dupRef)).toBe(false);
  });

  it("a bare message counts (the caller still checks the stored row); other errors do not", () => {
    expect(isWaitlistDuplicate(new Error("UNIQUE constraint failed"))).toBe(true);
    expect(isWaitlistDuplicate(new Error("D1_ERROR", { cause: new Error("UNIQUE constraint failed: index 'enquiries_waitlist_email_product_uq'") }))).toBe(true);
    expect(isWaitlistDuplicate(new Error("no such table: enquiries"))).toBe(false);
    expect(isWaitlistDuplicate("UNIQUE constraint failed: enquiries.reference")).toBe(false);
  });
});

describe("non-ASCII e-mails (PR 84 low: JS lower-case vs SQLite lower())", () => {
  it("cannot reach storage: the e-mail check accepts ASCII addresses only", () => {
    for (const e of ["élodie@example.test", "ÜNAL@example.test", "user@exämple.test", "يوزام@example.test"]) {
      expect(createLeadSchema.shape.email.safeParse(e).success, e).toBe(false);
    }
  });

  it("ASCII spellings that differ only in case and spaces give one stored value, and the index sees them as one", () => {
    const a = createLeadSchema.shape.email.parse("  Elodie.Unal@Example.TEST ");
    const b = createLeadSchema.shape.email.parse("elodie.unal@example.test");
    expect(a).toBe(b);
    const db = freshDb();
    insert(db, "USAM-N1", a);
    expect(isWaitlistDuplicate(caught(() => insert(db, "USAM-N2", b)))).toBe(true);
    const row = db.prepare("SELECT reference FROM enquiries WHERE kind = 'waitlist' AND email = ?").get(b) as { reference: string };
    expect(row.reference).toBe("USAM-N1");
  });
});
