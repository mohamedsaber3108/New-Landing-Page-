// POST /api/v1/admin/auth/setup: set a passphrase with a one-time invite link
// (O19-L14d). Public by nature; limits and checks are in lib/api/staff-setup.ts.
import { newRequestId } from "@/lib/api/envelope";
import { setupAccount } from "@/lib/api/staff-setup";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return setupAccount(request, newRequestId());
}
