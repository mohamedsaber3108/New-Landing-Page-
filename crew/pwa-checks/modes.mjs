import { chromium } from "playwright-core";
const base = "http://127.0.0.1:8787";
const exe = process.env.HOME + "/.cache/ms-playwright/chromium-1194/chrome-linux/chrome";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const UAS = {
  "Chrome desktop (Linux)": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  "Android Chrome": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  "iOS Safari": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  "Firefox desktop": "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  "Android Firefox": "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  "macOS Safari": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};
for (const [name, ua] of Object.entries(UAS)) {
  for (const prompt of [false, true]) {
    if (prompt && !/Chrome desktop|Android Chrome/.test(name)) continue;
    const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(base + "/about", { waitUntil: "networkidle" });
    await page.waitForTimeout(2500);
    if (prompt) {
      await page.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = () => { window.__prompted = true; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: "accepted" }); window.dispatchEvent(e); });
      await page.waitForTimeout(400);
    }
    const st = await page.evaluate(() => { const s = window.USAMPWA.getState(); return { mode: s.mode, native: s.nativePromptAvailable, sw: s.serviceWorker }; });
    const btn = page.locator(".footer-install-btn");
    const shown = (await btn.count()) > 0;
    let after = "-";
    if (shown) {
      await btn.click();
      await page.waitForTimeout(500);
      after = await page.evaluate(() => ({ panelOpen: window.USAMPWA.getState().visible, prompted: !!window.__prompted }));
      after = JSON.stringify(after);
    }
    console.log(`${name}${prompt ? " + beforeinstallprompt(synthetic)" : ""}: mode=${st.mode} native=${st.native} sw=${st.sw} | button shown=${shown} | after click=${after}`);
    await ctx.close();
  }
}
await browser.close();
