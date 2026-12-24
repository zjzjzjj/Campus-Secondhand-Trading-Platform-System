import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.resolve(process.cwd(), "../../.data/screenshots");
fs.mkdirSync(OUT, { recursive: true });

const issues = [];
const results = [];

function check(condition, name, detail = "") {
  if (condition) {
    results.push(`  ✓ ${name}`);
    console.log(`  ✓ ${name}`);
  } else {
    issues.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function inspect(page, label) {
  const metrics = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    text: document.body.innerText,
  }));
  if (metrics.overflow > 1) issues.push(`${label}: horizontal overflow ${metrics.overflow}px`);
  console.log(`[check] ${label} | overflow=${metrics.overflow}`);
  return metrics.text;
}

async function shot(page, name, options = {}) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), ...options });
  return inspect(page, name);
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
  console.log("\n[1] 桌面端买家：余额购买 → 待收货");
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const buyer = await desktop.newPage();
  wireErrors(buyer, "buyer");
  await loginAs(buyer, /买家/);

  await buyer.goto(`${BASE}/listings/l_06`, { waitUntil: "networkidle" });
  let text = await inspect(buyer, "payment-01-detail");
  check(text.includes("余额购买 · ¥95") && text.includes("申请面交"), "商品详情页同时提供余额购买与申请面交入口");
  await buyer.screenshot({ path: path.join(OUT, "payment-01-detail.png"), fullPage: true });

  await buyer.getByRole("button", { name: /余额购买 · ¥95/ }).click();
  await buyer.getByRole("button", { name: /确认支付 ¥95/ }).waitFor({ state: "visible", timeout: 8000 });
  text = await inspect(buyer, "payment-02-modal");
  check(text.includes("当前可用余额") && text.includes("¥520"), "购买弹窗显示买家当前可用余额");
  check(text.includes("确认后立即从余额扣款"), "余额购买确认弹窗说明扣款、下架与交付流程");
  check(text.includes("支付后余额") && text.includes("¥425"), "弹窗展示支付后的预计余额");
  await buyer.screenshot({ path: path.join(OUT, "payment-02-modal.png") });

  await buyer.getByPlaceholder(/图书馆一楼大厅/).fill("今天傍晚 6 点图书馆一楼大厅交付可以吗？");
  await buyer.getByRole("button", { name: /确认支付 ¥95/ }).click();
  await buyer.waitForURL((url) => url.pathname === "/orders", { timeout: 20000 });
  await buyer.waitForLoadState("networkidle");
  await buyer.getByRole("button", { name: /确认收货/ }).waitFor({ state: "visible", timeout: 15000 });
  text = await inspect(buyer, "payment-03-buyer-order");
  check(text.includes("待收货") && text.includes("余额购买"), "支付成功后跳转订单页并显示待收货、余额购买");
  check(text.includes("确认收货") && text.includes("去站内消息协商交付"), "买家订单卡片提供确认收货与站内协商入口");
  check(text.includes("¥95.00") || text.includes("95"), "订单卡片显示实付金额");
  await buyer.screenshot({ path: path.join(OUT, "payment-03-buyer-order.png"), fullPage: true });

  await buyer.goto(`${BASE}/listings/l_06`, { waitUntil: "networkidle" });
  text = await inspect(buyer, "payment-04-sold");
  check(text.includes("已售出"), "支付成功后商品详情页立即显示已售出");
  check(!text.includes("余额购买 ·"), "已售出商品不再显示余额购买按钮");
  await buyer.screenshot({ path: path.join(OUT, "payment-04-sold.png"), fullPage: true });

  console.log("\n[2] 桌面端买家：钱包流水与演示提现");
  await buyer.goto(`${BASE}/me/wallet`, { waitUntil: "networkidle" });
  text = await inspect(buyer, "payment-05-buyer-wallet");
  check(text.includes("¥425"), "买家钱包余额扣减为 425 元");
  check(text.includes("订单支付") && text.includes("-¥95"), "买家流水显示 -95 元订单支付");
  check(text.includes("余额提现") && text.includes("提 ¥20"), "钱包页展示余额提现卡片与快捷提现金额");
  await buyer.screenshot({ path: path.join(OUT, "payment-05-buyer-wallet.png"), fullPage: true });

  await buyer.getByRole("button", { name: "提 ¥20", exact: true }).click();
  await buyer.getByText("演示提现 ¥20.00 成功").waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  await buyer.waitForTimeout(900);
  text = await inspect(buyer, "payment-06-withdraw");
  check(text.includes("¥405"), "演示提现 20 元后买家余额变为 405 元");
  check(text.includes("-¥20") && text.includes("余额提现"), "提现后新增 -20 元余额提现流水");
  await buyer.screenshot({ path: path.join(OUT, "payment-06-withdraw.png"), fullPage: true });

  console.log("\n[3] 桌面端卖家：待收货订单与货款入账");
  const sellerContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const seller = await sellerContext.newPage();
  wireErrors(seller, "seller");
  await loginAs(seller, /卖家/);
  await seller.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  text = await inspect(seller, "payment-07-seller-order");
  check(text.includes("等待买家确认收货"), "卖家订单页显示等待买家确认收货");
  check(text.includes("买家已支付 ¥95") && text.includes("等待买家确认收货"), "卖家订单卡片显示买家已支付金额与等待收货状态");
  check(text.includes("余额购买"), "卖家可区分余额购买订单");
  await seller.screenshot({ path: path.join(OUT, "payment-07-seller-order.png"), fullPage: true });

  await seller.goto(`${BASE}/me/wallet`, { waitUntil: "networkidle" });
  text = await inspect(seller, "payment-08-seller-wallet");
  check(text.includes("¥1375"), "卖家钱包余额增加为 1375 元");
  check(text.includes("售出货款") && text.includes("+¥95"), "卖家流水显示 +95 元售出货款");
  await seller.screenshot({ path: path.join(OUT, "payment-08-seller-wallet.png"), fullPage: true });

  console.log("\n[4] 桌面端买家：确认收货与评价入口");
  await buyer.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  buyer.once("dialog", (dialog) => dialog.accept());
  await buyer.getByRole("button", { name: /确认收货/ }).click();
  await buyer.getByRole("button", { name: /评价这次交易/ }).waitFor({ state: "visible", timeout: 15000 });
  await buyer.waitForTimeout(500);
  text = await inspect(buyer, "payment-09-completed");
  check(text.includes("已完成") && text.includes("评价这次交易"), "确认收货后订单完成并出现互评入口");
  check(!text.includes("去站内消息协商交付"), "订单完成后不再显示待收货操作提示");
  await buyer.screenshot({ path: path.join(OUT, "payment-09-completed.png"), fullPage: true });
  await desktop.close();
  await sellerContext.close();

  console.log("\n[5] 手机端：详情购买入口、确认弹窗与钱包");
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  wireErrors(mobilePage, "mobile");
  await loginAs(mobilePage, /买家/);
  await mobilePage.goto(`${BASE}/listings/l_07`, { waitUntil: "networkidle" });
  text = await inspect(mobilePage, "payment-10-mobile-detail");
  check(text.includes("余额购买 · ¥28"), "手机端商品详情页显示余额购买按钮");
  await mobilePage.screenshot({ path: path.join(OUT, "payment-10-mobile-detail.png"), fullPage: true });

  await mobilePage.getByRole("button", { name: /余额购买 · ¥28/ }).click();
  await mobilePage.getByRole("button", { name: /确认支付 ¥28/ }).waitFor({ state: "visible", timeout: 8000 });
  text = await inspect(mobilePage, "payment-11-mobile-modal");
  check(text.includes("确认支付 ¥28") && text.includes("支付后余额"), "手机端余额购买弹窗可正常展示与操作");
  await mobilePage.screenshot({ path: path.join(OUT, "payment-11-mobile-modal.png") });

  await mobilePage.goto(`${BASE}/me/wallet`, { waitUntil: "networkidle" });
  text = await inspect(mobilePage, "payment-12-mobile-wallet");
  check(text.includes("余额提现") && text.includes("提 ¥20"), "手机端钱包页展示余额提现功能");
  await mobilePage.screenshot({ path: path.join(OUT, "payment-12-mobile-wallet.png"), fullPage: true });

  await mobilePage.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  text = await inspect(mobilePage, "payment-13-mobile-orders");
  check(text.includes("已完成") && text.includes("余额购买"), "手机端订单页展示余额购买与已完成订单");
  await mobilePage.screenshot({ path: path.join(OUT, "payment-13-mobile-orders.png"), fullPage: true });

  await mobile.close();
} finally {
  await browser.close();
}

console.log(`\n余额支付界面验收：${results.length} 项通过 / ${issues.length} 项问题`);
if (issues.length > 0) {
  console.error(issues.join("\n"));
  process.exit(1);
}