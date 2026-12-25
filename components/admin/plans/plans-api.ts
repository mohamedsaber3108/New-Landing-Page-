// Calls of the plans screens. One answer type for every write, like the other admin editors.
import type { Warning } from "@/lib/pricing/checks";
import type { FxStatus } from "@/lib/pricing/fx";
import type { PreflightLine } from "@/lib/pricing/preflight";
import type { Catalogue } from "@/lib/pricing/schema";
import type { PlansView } from "@/lib/pricing/view";

export type Entry = { content: Catalogue; revision: number; updatedBy: string | null; updatedAt: string };
export type VersionRow = { id: number; summary: string; publishedBy: string | null; publishedAt: string };
export type PlansData = { published: Entry | null; draft: Entry | null; versions: VersionRow[]; changes: string[]; warnings: Warning[]; preflight: Record<string, PreflightLine[]>; buttonsChecked: boolean };
export type FxData = FxStatus & { currencies: string[] };
export type Sent = { kind: "ok" | "ended" | "stepup" | "refused" | "conflict" | "failed"; message: string };

const PRICING = "/api/v1/admin/pricing";
const FX = "/api/v1/admin/fx";

async function get<T>(url: string): Promise<T | "failed" | "ended"> {
  try {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    const j = (await res.json().catch(() => null)) as { data?: T } | null;
    return res.ok && j?.data ? j.data : "failed";
  } catch {
    return "failed";
  }
}
async function send(url: string, method: string, body: unknown): Promise<Sent> {
  try {
    const res = await fetch(url, { method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return { kind: "ok", message: "" };
    const e = ((await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null)?.error;
    const message = e?.message ?? "";
    if (res.status === 401) return { kind: "ended", message };
    if (e?.code === "step_up_required") return { kind: "stepup", message };
    if (res.status === 409) return { kind: "conflict", message };
    return { kind: res.status === 400 || res.status === 422 || res.status === 403 ? "refused" : "failed", message };
  } catch {
    return { kind: "failed", message: "" };
  }
}

export const loadPlans = (check = false) => get<PlansData>(check ? `${PRICING}?check=1` : PRICING);
export const loadPreview = (region: string, lang: string, version: number | null) =>
  get<{ view: PlansView }>(`${PRICING}?preview=${region}&lang=${lang}${version === null ? "" : `&version=${version}`}`);
export const sendPlans = (method: "PUT" | "DELETE" | "POST", body: unknown) => send(PRICING, method, body);
export const loadFx = () => get<FxData>(FX);
export const sendFx = (body: unknown) => send(FX, "POST", body);
