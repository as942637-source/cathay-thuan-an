import { test, expect } from "@playwright/test";
import { ADMIN, Visitor } from "./helpers";

test.describe("admin dashboard (built SPA served at /admin/)", () => {
  test("login, every page renders without errors, human takeover from the inbox", async ({ page, request }) => {
    // a candidate who asks for Allen, so the inbox has something to take over
    const v = new Visitor(request);
    await v.start();
    await v.say("Tên tôi là Dashboard Test");
    await v.say("Cho mình gặp Allen");

    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/admin/");
    await page.locator('input[type="email"]').fill(ADMIN.email);
    await page.locator('input[type="password"]').fill(ADMIN.password);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByRole("navigation", { name: "Main" }).first()).toBeVisible();

    for (const name of ["Tổng quan", "Ứng viên", "Hội thoại", "Phỏng vấn", "Đào tạo & thi", "Chiến dịch", "Kho kiến thức", "Tự động hóa", "Phân tích", "Cài đặt"]) {
      await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name }).click();
      await expect(page.locator("main")).toBeVisible();
      await page.waitForLoadState("networkidle");
    }
    // channel status is shown honestly
    await expect(page.locator("main")).toContainText(/sandbox|Sandbox|chưa cấu hình|missing|thiếu/i);

    await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Hội thoại" }).click();
    await page.getByText("Dashboard Test").first().click();
    await page.locator("#composer").fill("Chào bạn, Allen đây.");
    await page.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(page.locator("main")).toContainText("Allen đây");
    const msgs = await (await v.get("/messages")).json();
    expect(msgs.mode).toBe("human");
    expect(msgs.messages.some((m: any) => m.role === "manager")).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test("dashboard is not reachable without login", async ({ request }) => {
    expect((await request.get("/api/admin/overview")).status()).toBe(401);
    const html = await request.get("/admin/candidates");
    expect(html.status()).toBe(200); // SPA shell only; all data needs a session
  });
});
