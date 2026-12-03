import { test, expect } from "@playwright/test";

test("mobile: widget opens full-screen, inputs are large enough, chat works", async ({ page }) => {
  await page.goto("/");
  const w = page.locator("#cathay-chat");
  await w.locator(".launcher").click();
  const box = await w.locator(".panel").boundingBox();
  const vp = page.viewportSize()!;
  expect(Math.round(box!.width)).toBe(vp.width);
  await w.locator(".btn.primary").click();
  const send = await w.locator(".send").boundingBox();
  expect(send!.height).toBeGreaterThanOrEqual(44);
  const fontSize = await w.locator("textarea").evaluate((e) => getComputedStyle(e).fontSize);
  expect(parseFloat(fontSize)).toBeGreaterThanOrEqual(16); // prevents iOS zoom-on-focus
  await w.locator(".chip").first().tap();
  await expect(w.locator(".msg.ai")).toHaveCount(2);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
