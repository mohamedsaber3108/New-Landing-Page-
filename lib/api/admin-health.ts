// System health (O19-L15), read only. Real values at request time: what the
// public status endpoint reports (publicStatus), whether the database answers,
// outbox counts per status, and the channel state (a fixed word, never the
// URL). Product links and secrets are left out.
import { count, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { OUTBOX_STATUSES, outboxEvents } from "@/db/schema";
import { notifyChannelState, type ChannelState } from "./admin-outbox";
import { publicStatus } from "./content";

type Db = { select: (cols: Record<string, unknown>) => { from: (t: unknown) => { where: (p: unknown) => PromiseLike<unknown[]> } } };

export type Health = {
  status: {
    overall: string;
    monitoringEnabled: boolean;
    incidents: number;
    components: { id: string; name: string; state: string; checkedAt: string | null }[];
  };
  database: boolean;
  outbox: Record<string, number | null>;
  channelState: ChannelState;
  asOf: string;
};

async function countStatus(status: (typeof OUTBOX_STATUSES)[number]): Promise<number> {
  const db = getDb() as unknown as Db;
  const rows = (await db.select({ n: count() }).from(outboxEvents).where(eq(outboxEvents.status, status))) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

// Real ping: SELECT 1 through drizzle. Any throw means the database is down.
async function pingDb(): Promise<boolean> {
  try {
    await (getDb() as unknown as { run: (q: unknown) => PromiseLike<unknown> }).run(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

export async function readHealth(): Promise<Health> {
  const s = publicStatus();
  const database = await pingDb();
  const outbox: Record<string, number | null> = {};
  for (const st of OUTBOX_STATUSES) {
    try {
      outbox[st] = await countStatus(st);
    } catch {
      outbox[st] = null; // unreadable is never shown as 0
    }
  }
  return {
    status: {
      overall: s.overall,
      monitoringEnabled: s.monitoringEnabled,
      incidents: s.incidents.length,
      components: s.components.map((c) => ({ id: c.id, name: c.name, state: c.state, checkedAt: c.checkedAt })),
    },
    database,
    outbox,
    channelState: notifyChannelState(),
    asOf: new Date().toISOString(),
  };
}
