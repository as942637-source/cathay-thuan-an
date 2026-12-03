import { test, expect } from "@playwright/test";
import { Admin } from "./helpers";

const w = (page: any) => page.locator("#cathay-chat");

test.describe("website chat widget (desktop)", () => {
  test("existing site still renders and the widget does not break it", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    await page.goto("/");
    await expect(page.locator("h1, .hero").first()).toBeVisible();
    await expect(w(page).locator(".launcher")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("consent → chat → reply; source/campaign attribution recorded", async ({ page, request }) => {
    const admin = await new Admin(request).login();
    expect((await admin.post("/campaigns", { campaign_code: "e2e-tt-01", campaign_name: "E2E TikTok test", channel: "tiktok" })).status()).toBe(200);
    await page.goto("/?source=tiktok&campaign=E2E-TT-01");
    await w(page).locator(".launcher").click();
    await expect(w(page).locator(".consent")).toContainText("chỉ để tuyển dụng");
    await expect(w(page).locator("textarea")).toHaveCount(0); // nothing can be typed before consent
    await w(page).locator(".btn.primary").click();
    await expect(w(page).locator(".msg.ai").first()).toContainText("trợ lý tuyển dụng AI");
    await expect(w(page).locator(".mode")).toContainText("thử nghiệm"); // mock mode is labelled
    await w(page).locator("textarea").fill("Mình muốn làm toàn thời gian");
    await w(page).locator("textarea").press("Enter");
    await expect(w(page).locator(".msg.ai")).toHaveCount(2);
    await expect(w(page).locator(".msg.candidate")).toContainText("toàn thời gian");
    // conversation survives a reload (server-side storage + visitor token)
    await page.reload();
    await w(page).locator(".launcher").click();
    await expect(w(page).locator(".msg.candidate")).toContainText("toàn thời gian");
    const list = (await admin.json("/candidates?source=tiktok")).candidates;
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].campaign_name).toBe("E2E TikTok test");
  });

  test("widget follows the site language switch", async ({ page }) => {
    await page.goto("/");
    await w(page).locator(".launcher").click();
    await expect(w(page).locator(".ttl strong")).toHaveText("Trợ lý tuyển dụng");
    await page.evaluate(() => (window as any).setLang("zh"));
    await expect(w(page).locator(".ttl strong")).toHaveText("招募助理");
    await expect(w(page).locator(".consent h3")).toHaveText("開始之前");
  });

  test("interview picker, data download and delete from the menu", async ({ page }) => {
    await page.goto("/");
    await w(page).locator(".launcher").click();
    await w(page).locator(".btn.primary").click();
    await w(page).locator(".chip.gold").click();
    await w(page).locator(".slot").first().click();
    await w(page).locator(".book .btn.primary").click();
    await expect(w(page).locator(".banner")).toContainText("chờ xác nhận");

    await w(page).locator(".menu-btn").click();
    const dl = page.waitForEvent("download");
    await w(page).locator(".menu-item", { hasText: "Tải dữ liệu" }).click();
    const file = await dl;
    expect(file.suggestedFilename()).toContain("my-data");

    page.once("dialog", (d: any) => d.accept());
    await w(page).locator(".menu-item.danger").click();
    await expect(w(page).locator(".consent")).toBeVisible();
    const token = await page.evaluate(() => localStorage.getItem("cca-visitor-token"));
    expect(token).toBeNull();
  });

  test("privacy page is available in three languages", async ({ page }) => {
    await page.goto("/privacy.html?lang=zh");
    await expect(page.locator("h1.on")).toContainText("個人資料處理告知");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.locator("h1.on")).toContainText("Personal data notice");
  });
});
