import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function loginAs(page: Page, role: "buyer" | "seller" | "admin") {
  await page.goto("/login");
  const patterns = { buyer: /买家/, seller: /卖家/, admin: /管理员/ };
  await page.getByRole("button", { name: patterns[role] }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test.describe("青禾集市关键路径", () => {
test("校园圈可以刷帖、按分类筛选并点赞收藏评论", async ({ page }) => {
    await loginAs(page, "buyer");
    await page.goto("/community");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("校园圈");
    await expect(page.locator("main article").first()).toBeVisible();
    expect(await page.locator("main article").count()).toBeGreaterThanOrEqual(4);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "关注", exact: true }).click();
    await expect(page).toHaveURL(/tab=following/);
    await expect(page.locator("main article").first()).toBeVisible();
    await expect(page.getByText("期末周图书馆生存指南")).toHaveCount(0);

    await page.getByRole("button", { name: "学习", exact: true }).click();
    await expect(page).toHaveURL(/category=study/);
    const studyCard = page.getByRole("link", { name: /设计系作品集排版灵感/ }).first();
    await expect(studyCard).toBeVisible();
    await studyCard.click();
    await expect(page).toHaveURL(/\/community\/p_08$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("设计系作品集排版灵感");

    const likeButton = page.getByRole("button", { name: /^(点赞|已赞)/ });
    const likedBefore = await likeButton.getAttribute("aria-pressed");
    await likeButton.click();
    await expect(likeButton).toHaveAttribute("aria-pressed", likedBefore === "true" ? "false" : "true");

    const favoriteButton = page.getByRole("button", { name: /^(收藏|已收藏)/ });
    const favoriteBefore = await favoriteButton.getAttribute("aria-pressed");
    await favoriteButton.click();
    await expect(favoriteButton).toHaveAttribute("aria-pressed", favoriteBefore === "true" ? "false" : "true");

    const commentText = `Playwright 校园圈评论 ${Date.now()}`;
    await page.getByLabel("写评论").fill(commentText);
    await page.getByRole("button", { name: "发布评论" }).click();
    await expect(page.getByText(commentText)).toBeVisible();

    await page.getByRole("link", { name: /唐可/ }).first().click();
    await expect(page).toHaveURL(/\/community\/user\/u_tang$/);
    await expect(page.getByRole("heading", { name: "唐可" })).toBeVisible();
    const followButton = page.getByRole("button", { name: "已关注", exact: true });
    if (await followButton.count()) {
      await followButton.click();
      const unfollowedButton = page.getByRole("button", { name: "关注", exact: true });
      await expect(unfollowedButton).toBeVisible();
      await unfollowedButton.click();
      await expect(page.getByRole("button", { name: "已关注", exact: true })).toBeVisible();
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("卖家可以发布带图片并关联闲置的笔记", async ({ page }) => {
    await loginAs(page, "seller");
    await page.goto("/community/new");
    await expect(page.getByRole("heading", { name: "发布笔记" })).toBeVisible();

    const title = `Playwright 发布测试 ${Date.now().toString().slice(-6)}`;
    await page.getByLabel("笔记标题").fill(title);
    const imagePath = path.resolve(process.cwd(), "public/demo/community/office-desk.webp");
    await page.locator('input[type="file"]').setInputFiles(imagePath);
    await expect(page.getByAltText("已上传图片 1")).toBeVisible();

    await page.getByLabel("笔记正文").fill("这是一条由 Playwright 自动发布的测试笔记，用来验证图片上传、关联闲置和发布流程是否畅通。");
    await page.getByRole("button", { name: /^闲置/ }).click();
    await page.getByLabel(/关联我的在售闲置/).selectOption("l_03");
    await expect(page.getByText(/已关联：「Keychron K3 矮轴机械键盘」/)).toBeVisible();

    await page.getByRole("button", { name: "发布笔记", exact: true }).click();
    await expect(page).toHaveURL(/\/community\/[a-f0-9-]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText("笔记同款闲置 · 在售")).toBeVisible();
    await expect(page.getByRole("link", { name: /去看看/ })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("首页、搜索与商品详情可正常浏览", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("让闲置");
    await expect(page.getByRole("navigation", {name:"按分类逛逛"})).toBeVisible();
    await expect(page.getByText("最新上架")).toBeVisible();

    await page.goto("/listings?q=" + encodeURIComponent("耳机"));
    await expect(page.getByRole("heading", { name: /搜索结果/ })).toBeVisible();
    await expect(page.getByText("Sony WH-1000XM4")).toBeVisible();

    await page.getByRole("link", { name: /Sony WH-1000XM4/ }).first().click();
    await expect(page.getByRole("heading", { name: /Sony WH-1000XM4/ }).first()).toBeVisible();
    await expect(page.getByText("交易与交付小提醒")).toBeVisible();
  });

  test("首屏动态可暂停，搜索可用，AI 按需展开", async ({ page }) => {
    await page.goto("/");
    const pause = page.getByRole("button", { name: "暂停光效" });
    await pause.click();
    await page.reload();
    await page.getByRole("button", { name: "播放光效" }).click();
    await expect(pause).toBeVisible();
    const search = page.getByRole("searchbox", { name: "搜索闲置" });
    await search.fill("耳机");
    await page.getByRole("button", { name: "搜索", exact: true }).click();
    await expect(page.getByText(/找到 [1-9]\d* 件在售闲置/)).toBeVisible();
    await expect(page.getByLabel("描述你的需求")).toBeHidden();
    if (page.viewportSize()!.width < 768) {
      const filters = page.getByRole("button", { name: "筛选", exact: true });
      await filters.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
    }
    await page.goto("/");
    await page.getByRole("link", { name: /试试 AI 选品助手/ }).click();
    await expect(page.getByLabel("描述你的需求")).toBeFocused();
  });

  test("买家登录、查看面交订单和交接码", async ({ page }) => {
    await loginAs(page, "buyer");
    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: "交易订单" })).toBeVisible();
    await expect(page.getByText("我的面交交接码")).toBeVisible();
    await expect(page.getByText("482916")).toBeVisible();
    await page.getByRole("navigation", { name: "订单进度" }).getByRole("link", { name: /^待面交/ }).click();
    await expect(page).toHaveURL(/stage=meetup/);
    await expect(page.getByText("482916")).toBeVisible();
    await page.getByRole("navigation", { name: "订单进度" }).getByRole("link", { name: /^待面交/ }).click();
    await expect(page).not.toHaveURL(/stage=meetup/);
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
    await expect(page.getByText("交易流程中").first()).toBeVisible();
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
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.getByRole("link", { name: /^退款介入/ }).first().click();
    await expect(page.getByRole("heading", { name: "最近裁决" })).toBeVisible();
    await page.goto("/admin/verifications");
    await expect(page.getByRole("heading", { name: "校园认证审核" })).toBeVisible();
    await page.goto("/admin/reports");
    await expect(page.getByRole("heading", { name: "举报处理" })).toBeVisible();
    await expect(page.getByText(/待处理 \d+ 条/)).toBeVisible();
  });
});