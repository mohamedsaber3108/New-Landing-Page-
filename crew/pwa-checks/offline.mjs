import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
const base = "http://127.0.0.1:8787";
const browser = await chromium.launch({ executablePath: process.env.HOME + "/.cache/ms-playwright/chromium-1194/chrome-linux/chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(base + "/about", { waitUntil: "networkidle" });
await page.waitForTimeout(3500);
await page.reload({ waitUntil: "networkidle" });
const pre = await page.evaluate(async () => {
  const keys = await caches.keys();
  const c = await caches.open(keys[0]);
  const r = await c.match("/pwa/offline");
  const t = r ? await r.text() : "";
  return { controlled: !!navigator.serviceWorker.controller, cachedOfflineStatus: r?.status, cachedOfflineRedirected: r?.redirected, cachedOfflineTitle: (t.match(/<title>([^<]*)/) || [])[1] };
});
console.log("A. before going offline:", JSON.stringify(pre));
// Reproduce the earlier result: Playwright's setOffline does not stop the service worker's own network calls.
await ctx.setOffline(true);
const t1 = await page.goto(base + "/pricing", { waitUntil: "load" }).then(async (r) => `${r.status()} title=${await page.title()}`).catch((e) => "ERR " + e.message.slice(0, 50));
console.log("B. setOffline(true) only:", t1);
await ctx.setOffline(false);
// Real offline: stop the server.
spawnSync("pkill", ["-f", "wrangler.js dev"]);
await new Promise((r) => setTimeout(r, 2500));
let dead = "server still up";
try { await fetch(base + "/", { signal: AbortSignal.timeout(2000) }); } catch { dead = "server stopped (fetch fails)"; }
console.log("C.", dead);
for (const path of ["/pricing", "/about"]) {
  const res = await page.goto(base + path, { waitUntil: "load" }).then(async (r) => `${r?.status()} title="${await page.title()}"`).catch((e) => "ERR " + e.message.slice(0, 80));
  const h1 = await page.locator("h1").first().innerText().catch(() => "-");
  console.log(`D. real offline ${path}: ${res} | h1="${h1}"`);
}
await page.screenshot({ path: process.env.OUT + "/offline-page.png" });
await browser.close();
