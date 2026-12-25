// The only conversion on this site. USD is the one source for every currency; EGP is never converted (Egypt has its own price).
// Input is whole cents. The result is a number to show, in the target currency.

/** Decimal places used when showing a currency. Everything not listed uses 2. */
export const DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, VND: 0, IDR: 0, NGN: 0, PKR: 0, UGX: 0, TZS: 0, BHD: 3, KWD: 3, OMR: 3, JOD: 3, TND: 3 };
const STEPS = [10000, 5000, 1000, 500, 100, 50, 10, 5, 1, 0.5, 0.1, 0.05, 0.01, 0.005, 0.001];
/** A rounded price never moves more than 1% from the exact conversion. */
export const MAX_DRIFT = 0.01;

export function convertFromUsd(usdMinor: number, rate: number, currency: string): number {
  if (!Number.isInteger(usdMinor) || usdMinor < 0) throw new Error("usdMinor must be a whole number of cents");
  if (!Number.isFinite(rate) || rate <= 0) throw new Error("bad rate");
  if (currency === "EGP") throw new Error("EGP is never converted: use the EGP price in the catalogue");
  if (usdMinor === 0) return 0;
  const raw = (usdMinor / 100) * rate;
  const decimals = DECIMALS[currency] ?? 2;
  const smallest = 10 ** -decimals;
  for (const step of STEPS) {
    if (step < smallest) break;
    const rounded = Math.round(raw / step) * step;
    if (rounded > 0 && Math.abs(rounded - raw) / raw <= MAX_DRIFT) return Number(rounded.toFixed(decimals));
  }
  return Number(raw.toFixed(decimals));
}
