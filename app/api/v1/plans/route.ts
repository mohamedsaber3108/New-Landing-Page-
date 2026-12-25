// GET /api/v1/plans?region=EG&lang=ar : the public plans for one country. Only products whose prices are on,
// visible plans and proven rows. No draft, no proof note, no exchange rate.
import { newRequestId, ok } from "@/lib/api/envelope";
import { publicPlans } from "@/lib/pricing/public";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const plans = await publicPlans(q.get("region"), q.get("lang") === "ar" ? "ar" : "en");
  return ok({ plans }, { requestId: newRequestId(), headers: { "Cache-Control": "no-store" } });
}
