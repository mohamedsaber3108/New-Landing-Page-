// P6: published page text for the public pages. The store is loaded lazily: it pulls in the Workers
// runtime ("cloudflare:"), which a plain Node server (the CI axe job) cannot load. Any problem keeps
// the built-in text.
import type { PublicOverrides } from "./apply";

export async function loadPublicOverrides(): Promise<PublicOverrides | undefined> {
  try {
    const { readPublishedOverrides } = await import("./store");
    const all = await readPublishedOverrides();
    const out: PublicOverrides = {};
    if (all.home) out.home = all.home;
    if (all.contact) out.contact = all.contact;
    const products: NonNullable<PublicOverrides["products"]> = {};
    for (const [k, v] of Object.entries(all)) if (k.startsWith("product_")) products[k.slice(8)] = v;
    if (Object.keys(products).length) out.products = products;
    const pages: NonNullable<PublicOverrides["pages"]> = {};
    for (const [k, v] of Object.entries(all)) if (k.startsWith("page_")) pages[k.slice(5)] = v;
    if (Object.keys(pages).length) out.pages = pages;
    return Object.keys(out).length ? out : undefined;
  } catch {
    return undefined;
  }
}
