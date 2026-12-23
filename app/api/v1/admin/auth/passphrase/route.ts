// POST /api/v1/admin/auth/passphrase: the signed-in staff member changes their own passphrase (P6.8).
import { newRequestId } from "@/lib/api/envelope";
import { changeOwnPassphrase } from "@/lib/api/staff-own-passphrase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return changeOwnPassphrase(request, newRequestId());
}
