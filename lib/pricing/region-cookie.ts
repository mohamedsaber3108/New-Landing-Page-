// Browser only: the country a visitor picked for prices. Written only on that choice.
import { REGION_COOKIE } from "./regions";

export function writeRegionCookie(country: string): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${REGION_COOKIE}=${country}; Path=/; Max-Age=${365 * 24 * 60 * 60}; SameSite=Lax${secure}`;
}
export function clearRegionCookie(): void {
  if (typeof document !== "undefined") document.cookie = `${REGION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
