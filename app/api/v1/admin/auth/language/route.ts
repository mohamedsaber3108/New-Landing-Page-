// PATCH /api/v1/admin/auth/language: the signed-in staff member saves their admin language (P2.1).
import { newRequestId } from "@/lib/api/envelope";
import { setLanguage } from "@/lib/api/staff-language";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  return setLanguage(request, newRequestId());
}
