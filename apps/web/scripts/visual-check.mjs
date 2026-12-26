import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.resolve(process.cwd(), "../../.data/screenshots");
fs.mkdirSync(OUT, { recursive: true });

const issues = [];

async function inspect(page, label) {
  const metrics = await page.evaluate(() => ({
    title: document.title,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    bodyText: document.body.innerText.slice(0, 160).replace(/\n/g, " "),
  }));
  if (metrics.overflow > 1) issues.push(`${label}: horizontal overflow ${metrics.overflow}px`);
  console.log(`[check] ${label} | overflow=${metrics.overflow} | ${metrics.title}`);
}

async function shot(page, name, options = {}) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), ...options });
  await inspect(page, name);
}

async function loginAs(page, rolePattern) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: rolePattern }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15000 });
  await page.waitForLoadState("networkidle");
}

function wireErrors(page, prefix) {
  page.on("pageerror", (error) => issues.push(`${prefix} pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") issues.push(`${prefix} console: ${message.text().slice(0, 220)}`);
  });
}

const browser = await chromium.launch({ headless: true });

try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await desktop.newPage();
  wireErrors(page, "desktop");

  await page.goto(BASE, { waitUntil: "networkidle" });
  await shot(page, "new-home", { fullPage: true });
  if (!(await page.getByRole("link", { name: /试试 AI 选品助手/ }).count())) issues.push("desktop-home: 缺少 AI 选品助手入口");

  await page.goto(`${BASE}/listings`, { waitUntil: "networkidle" });
  await shot(page, "new-listings", { fullPage: true });
  if (!(await page.getByRole("heading", { name: /说说你的身份和目标/ }).count())) issues.push("desktop-listings: 缺少 AI 选品助手标题");

  await page.locator("#ai-advisor summary").click();
  const aiInput = page.getByLabel("描述你的需求");
  await aiInput.fill("我是大三计算机专业的，准备考研");
  await page.getByRole("button", { name: /帮我选一选/ }).click();
  await page.getByText("选品建议", { exact: false }).waitFor({ state: "visible", timeout: 90000 });
  await page.waitForTimeout(400);
  const advisor = page.locator("#ai-advisor");
  await advisor.scrollIntoViewIfNeeded();
  await advisor.screenshot({ path: path.join(OUT, "new-ai-advisor.png") });
  await inspect(page, "new-ai-advisor");
  const advisorText = await advisor.innerText();
  if (/glm|GLM-|视觉模型|文字模型|visionModel|textModel/i.test(await page.locator("body").innerText())) {
    issues.push("desktop-listings: 页面出现模型型号字样");
  }
  console.log(`[ai] ${advisorText.replace(/\n+/g, " ").slice(0, 220)}`);

  await page.goto(`${BASE}/listings?category=digital`, { waitUntil: "networkidle" });
  await shot(page, "new-listings-digital", { fullPage: true });

  await page.goto(`${BASE}/listings?category=kaoyan`, { waitUntil: "networkidle" });
  await shot(page, "new-listings-kaoyan", { fullPage: true });

  await page.goto(`${BASE}/listings/l_01`, { waitUntil: "networkidle" });
  await shot(page, "new-listing-detail", { fullPage: true });

  await loginAs(page, /买家/);
  await page.goto(`${BASE}/me`, { waitUntil: "networkidle" });
  await shot(page, "new-me", { fullPage: true });

  await page.goto(`${BASE}/me/wallet`, { waitUntil: "networkidle" });
  await shot(page, "new-wallet", { fullPage: true });
  const walletBefore = await page.locator("section").first().innerText();
  await page.getByRole("button", { name: "充 ¥50", exact: true }).click();
  await page.getByText("演示充值", { exact: false }).first().waitFor();
  await page.waitForTimeout(1200);
  await shot(page, "new-wallet-after", { fullPage: true });
  const walletAfter = await page.locator("section").first().innerText();
  console.log(`[wallet] before=${walletBefore.split("\n").find((l) => l.includes("¥"))} after=${walletAfter.split("\n").find((l) => l.includes("¥"))}`);
  if (walletBefore === walletAfter) issues.push("wallet: 充值后余额展示未变化");

  await page.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  await shot(page, "new-orders", { fullPage: true });
  if (!(await page.getByText(/信誉/).count())) issues.push("orders: 未展示对方信誉");

  await page.goto(`${BASE}/community/user/u_chen`, { waitUntil: "networkidle" });
  await shot(page, "new-profile-reviews", { fullPage: true });
  if (!(await page.getByRole("heading", { name: "交易评价" }).count())) issues.push("community-user: 缺少交易评价区");
  if (!(await page.getByText("卖家信誉").count()) || !(await page.getByText("买家信誉").count())) {
    issues.push("community-user: 缺少买卖双方信誉卡");
  }
  await desktop.close();

  const sellerContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const sellerPage = await sellerContext.newPage();
  wireErrors(sellerPage, "seller");
  await loginAs(sellerPage, /卖家/);
  await sellerPage.goto(`${BASE}/sell`, { waitUntil: "networkidle" });
  await shot(sellerPage, "new-sell", { fullPage: true });
  const subSelect = sellerPage.getByLabel("子分类");
  if (!(await subSelect.count())) issues.push("sell: 缺少子分类选择");
  const firstOptions = await subSelect.locator("option").allTextContents();
  console.log(`[sell] 默认大类子分类: ${firstOptions.join(" / ")}`);
  const topSelect = sellerPage.locator("select").filter({ has: sellerPage.locator("option", { hasText: "数码电子" }) }).first();
  await topSelect.selectOption({ label: "数码电子" });
  const digitalOptions = await subSelect.locator("option").allTextContents();
  console.log(`[sell] 数码电子子分类: ${digitalOptions.join(" / ")}`);
  if (!digitalOptions.includes("手机") || !digitalOptions.includes("耳机音箱")) issues.push("sell: 大类切换后子分类未级联");
  await sellerPage.waitForTimeout(300);
  await sellerPage.locator("form").first().screenshot({ path: path.join(OUT, "new-sell-cascade.png") });
  await sellerContext.close();

  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const adminPage = await adminContext.newPage();
  wireErrors(adminPage, "admin");
  await loginAs(adminPage, /管理员/);
  await adminPage.goto(`${BASE}/admin/taxonomy`, { waitUntil: "networkidle" });
  await shot(adminPage, "new-admin-taxonomy", { fullPage: true });
  if (!(await adminPage.getByText(/个大类/).count())) issues.push("admin-taxonomy: 缺少分类树统计");
  await adminContext.close();

  const mobile = await browser.newContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const m = await mobile.newPage();
  wireErrors(m, "mobile");
  await m.goto(BASE, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-home", { fullPage: true });
  await m.goto(`${BASE}/listings`, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-listings");
  await m.locator("#ai-advisor summary").click();
  await m.getByLabel("描述你的需求").fill("刚搬进宿舍，想布置一下书桌");
  await m.getByRole("button", { name: /帮我选一选/ }).click();
  await m.getByText("选品建议", { exact: false }).waitFor({ state: "visible", timeout: 90000 });
  await m.waitForTimeout(400);
  await m.locator("#ai-advisor").scrollIntoViewIfNeeded();
  await shot(m, "new-mobile-ai-advisor", { fullPage: true });
  await loginAs(m, /买家/);
  await m.goto(`${BASE}/me/wallet`, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-wallet", { fullPage: true });
  await m.goto(`${BASE}/me`, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-me", { fullPage: true });
  await m.goto(`${BASE}/community/user/u_chen`, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-profile", { fullPage: true });
  await m.goto(`${BASE}/sell`, { waitUntil: "networkidle" });
  await shot(m, "new-mobile-sell", { fullPage: true });
  await mobile.close();
} finally {
  await browser.close();
}

console.log("\nVISUAL ISSUES:");
if (issues.length === 0) console.log("none");
else for (const issue of issues) console.log("-", issue);
process.exit(issues.length > 0 ? 1 : 0);