// LM-NF-01 in a real browser: the guide's suggested product link carries only
// from=usam, the page language and a fixed goal code, never the typed words.
import { test, expect } from "@playwright/test";

test("guide hand-off link: fixed codes only, no typed text", async ({ page }) => {
  await page.goto("/");
  await page.locator("button.guide-trigger").click();
  const dialog = page.locator("[role=dialog].guide-dialog");
  await expect(dialog).toBeVisible();
  const typed = "I want to learn data analysis, my name is Test Person";
  await dialog.locator("#usam-goal").fill(typed);
  await dialog.locator("form.guide-form button[type=submit]").click();
  const link = dialog.locator(".guide-answer a.primary-button");
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  const u = new URL(href);
  expect(u.protocol).toBe("https:");
  expect(u.hostname.endsWith("usamif.com")).toBe(true);
  expect([...u.searchParams.keys()].sort()).toEqual(["from", "goal", "lang"]);
  expect(u.searchParams.get("from")).toBe("usam");
  expect(u.searchParams.get("lang")).toBe("en");
  expect(u.searchParams.get("goal")).toMatch(/^[a-z]+(-[a-z]+)*$/);
  for (const word of ["data", "analysis", "Test", "Person", "name"]) expect(href).not.toContain(word);
  await expect(link).toHaveAttribute("target", "_blank");
});
