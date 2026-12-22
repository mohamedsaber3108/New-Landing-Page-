// GET /api/v1/status: each product is "operational" or "trouble", from a real check of
// its home page (lib/status/product-status.ts), cached for 5 minutes. No timestamps.
import { newRequestId, ok } from "@/lib/api/envelope";
import { getProductStatus } from "@/lib/status/product-status";

export async function GET() {
  const requestId = newRequestId();
  const s = await getProductStatus();
  return ok(
    {
      overall: s.overall,
      components: s.components.map((c) => ({ id: c.id, name: c.name, state: c.state })),
      incidents: [] as Array<Record<string, unknown>>,
    },
    { requestId },
  );
}
