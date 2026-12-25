// Money as text. Western digits in both languages, as everywhere on this site.
import { DECIMALS } from "./convert";
export function formatMoney(amount: number, currency: string, lang: "en" | "ar"): string {
  const digits = Number.isInteger(amount) ? 0 : (DECIMALS[currency] ?? 2);
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US", { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
}
