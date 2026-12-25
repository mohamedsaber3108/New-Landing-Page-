// What the price line says about tax. Display only, no tax advice. A rate shows only after staff
// verified it with a source and a date. Egypt always shows the full price with tax inside.
import type { Catalogue } from "./schema";

export type TaxNote = { included: boolean; ratePercent: number | null };
export function taxNote(taxes: Catalogue["taxes"], region: string): TaxNote {
  const row = taxes.find((t) => t.country === region);
  const ratePercent = row?.verifiedOn ? row.ratePercent : null;
  if (region === "EG") return { included: true, ratePercent };
  return { included: row?.mode === "included" && ratePercent !== null, ratePercent };
}
