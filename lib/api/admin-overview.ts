// Admin Overview counts (LND-ADM-07, order 019 s.11): real numbers read from
// D1 at request time, never typed in. Each card is shown only to a role that
// may view its area, and a card that cannot be read says so: it is never
// shown as 0.
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { adminAudit, enquiries, outboxEvents, privacyRequests } from "@/db/schema";
import type { AuditActor } from "./audit";
import { roleHas, type Permission } from "./staff-permissions";

export const OVERVIEW_CARDS = ["new_leads", "open_privacy_requests", "failed_outbox", "last_audit"] as const;
export type OverviewCardId = (typeof OVERVIEW_CARDS)[number];

/** Which permission a role needs to see each card. */
export const CARD_PERMISSION: Record<OverviewCardId, Permission> = {
  new_leads: "leads:view",
  open_privacy_requests: "privacy_requests:view",
  failed_outbox: "outbox:view",
  last_audit: "audit:view",
};

/** Definitions: which rows each number counts. Kept next to the queries. */
export const LEAD_NEW_STATUSES = ["received"] as const;
export const PRIVACY_OPEN_STATUSES = ["received", "identity_verification", "in_review", "action_in_progress"] as const;
export const OUTBOX_FAILED_STATUSES = ["failed", "dead_letter"] as const;

export type OverviewCard =
  | { id: OverviewCardId; ok: true; value: number | string | null }
  | { id: OverviewCardId; ok: false; error: "unavailable" };

type Db = {
  select: (cols?: Record<string, unknown>) => {
    from: (t: unknown) => {
      where: (p: unknown) => PromiseLike<unknown[]>;
      orderBy: (o: unknown) => { limit: (n: number) => PromiseLike<unknown[]> };
    };
  };
};
const db = () => getDb() as unknown as Db;

async function countWhere(table: { id: unknown; status: unknown }, statuses: readonly string[]): Promise<number> {
  let total = 0;
  for (const status of statuses) {
    const rows = await db().select({ id: table.id }).from(table).where(eq(table.status as never, status));
    total += rows.length;
  }
  return total;
}

async function read(id: OverviewCardId): Promise<number | string | null> {
  switch (id) {
    case "new_leads":
      return countWhere(enquiries, LEAD_NEW_STATUSES);
    case "open_privacy_requests":
      return countWhere(privacyRequests, PRIVACY_OPEN_STATUSES);
    case "failed_outbox":
      return countWhere(outboxEvents, OUTBOX_FAILED_STATUSES);
    case "last_audit": {
      const rows = (await db().select({ ts: adminAudit.ts }).from(adminAudit).orderBy(desc(adminAudit.id)).limit(1)) as { ts: string }[];
      return rows[0]?.ts ?? null;
    }
  }
}

/** Cards this actor may see. Break-glass sees all; anonymous sees none. */
export function visibleCards(actor: AuditActor | null): OverviewCardId[] {
  if (!actor || actor.type === "anonymous") return [];
  if (actor.type === "break_glass") return [...OVERVIEW_CARDS];
  return OVERVIEW_CARDS.filter((id) => roleHas(actor.role, CARD_PERMISSION[id]));
}

export async function readOverview(actor: AuditActor | null): Promise<{ cards: OverviewCard[]; asOf: string }> {
  const cards: OverviewCard[] = [];
  for (const id of visibleCards(actor)) {
    try {
      cards.push({ id, ok: true, value: await read(id) });
    } catch {
      cards.push({ id, ok: false, error: "unavailable" });
    }
  }
  return { cards, asOf: new Date().toISOString() };
}
