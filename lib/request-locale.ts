// Server-only: the visitor locale for this request, from the usam-locale cookie.
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, localeFromCookie, prefersArabic, type SiteLocale } from "./locale";

export async function requestLocale(): Promise<SiteLocale> {
  // No try/catch on purpose: outside a request (e.g. a build-time prerender)
  // cookies() throws, and that must surface instead of silently baking an
  // English page. The pages and layout are force-dynamic, so it never happens
  // in normal operation.
  const store = await cookies();
  return localeFromCookie(store.get(LOCALE_COOKIE)?.value);
}

/** The staff area opens in Arabic until the staff member picks a language (the usam-locale cookie). */
export async function requestAdminLocale(): Promise<SiteLocale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return value ? localeFromCookie(value) : "ar";
}

/** True when no language is saved and the browser asks for Arabic first. Used only to offer Arabic, never to redirect. */
export async function offerArabic(): Promise<boolean> {
  if ((await cookies()).get(LOCALE_COOKIE)?.value) return false;
  return prefersArabic((await headers()).get("accept-language"));
}
