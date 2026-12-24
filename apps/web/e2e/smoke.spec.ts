import { expect, test, type Page } from "@playwright/test";

async function loginAs(page: Page, role: "buyer" | "seller" | "admin") {
  await page.goto("/login");
  const patterns = { buyer: /买家/, seller: /卖家/, admin: /管理员/ };
  await page.getByRole("button", { name: patterns[role] }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("青禾集市关键路径", () => {
  test("首页、搜索与商品详情可正常浏览", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("让闲置");
    await expect(page.getByText("本周精选")).toBeVisible();
    await expect(page.getByText("新鲜上架")).toBeVisible();

    await page.goto("/listings?q=" + encodeURIComponent("耳机"));
    await expect(page.getByRole("heading", { name: /搜索结果/ })).toBeVisible();
    await expect(page.getByText("Sony WH-1000XM4")).toBeVisible();

    await page.getByRole("link", { name: /Sony WH-1000XM4/ }).first().click();
    await expect(page.getByRole("heading", { name: /Sony WH-1000XM4/ }).first()).toBeVisible();
    await expect(page.getByText("安心面交小提醒")).toBeVisible();
  });

  test("买家登录、查看面交订单和交接码", async ({ page }) => {
    await loginAs(page, "buyer");
    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: "面交订单" })).toBeVisible();
    await expect(page.getByText("我的面交交接码")).toBeVisible();
    await expect(page.getByText("482916")).toBeVisible();
    await expect(page.getByText("西昊人体工学椅 M57 带脚托")).toBeVisible();
  });

  test("买家在聊天页发送实时消息", async ({ page }) => {
    await loginAs(page, "buyer");
    await page.goto("/messages/c_1");
    await expect(page.getByText("iPad Air 5 64G 蓝色 带原装笔").first()).toBeVisible();
    const message = `Playwright 实时消息 ${Date.now()}`;
    const input = page.getByPlaceholder(/问问成色/);
    await input.fill(message);
    await input.press("Enter");
    await expect(page.getByText(message)).toBeVisible();
  });

  test("卖家可以查看我的闲置并管理商品", async ({ page }) => {
    await loginAs(page, "seller");
    await page.goto("/me/listings");
    await expect(page.getByRole("heading", { name: "我的闲置" })).toBeVisible();
    await expect(page.getByText("西昊人体工学椅 M57 带脚托")).toBeVisible();
    await expect(page.getByText("面交流程中").first()).toBeVisible();
  });

  test("未认证用户进入发布页会看到认证引导", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/邮箱/).fill("pending@demo.edu.cn");
    await page.getByLabel(/密码/).fill("Demo123456!");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"));
    await page.goto("/sell");
    await expect(page.getByText("认证正在审核中")).toBeVisible();
    await expect(page.getByRole("link", { name: /查看认证进度/ })).toBeVisible();
  });

  test("管理员可以进入后台并看到举报与认证", async ({ page }) => {
    await loginAs(page, "admin");
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole("heading", { name: "数据概览" })).toBeVisible();
    await page.goto("/admin/verifications");
    await expect(page.getByRole("heading", { name: "校园认证审核" })).toBeVisible();
    await page.goto("/admin/reports");
    await expect(page.getByRole("heading", { name: "举报处理" })).toBeVisible();
    await expect(page.getByText(/待处理 \d+ 条/)).toBeVisible();
  });
});