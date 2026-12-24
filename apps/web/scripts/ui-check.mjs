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
    bodyText: document.body.innerText.slice(0, 100).replace(/\n/g, " "),
  }));
  if (metrics.overflow > 1) issues.push(`${label}: horizontal overflow ${metrics.overflow}px`);
  console.log(`[ok] ${label} | ${metrics.title} | overflow=${metrics.overflow} | ${metrics.bodyText}`);
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage });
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
  await shot(page, "desktop-home", true);
  await page.goto(`${BASE}/listings`, { waitUntil: "networkidle" });
  await shot(page, "desktop-listings");
  await page.goto(`${BASE}/listings/l_01`, { waitUntil: "networkidle" });
  await shot(page, "desktop-listing-detail");
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await shot(page, "desktop-login");

  await loginAs(page, /买家/);
  await page.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  await shot(page, "desktop-orders");
  await page.goto(`${BASE}/messages/c_1`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await shot(page, "desktop-chat");
  await page.goto(`${BASE}/me`, { waitUntil: "networkidle" });
  await shot(page, "desktop-me");
  await page.goto(`${BASE}/community`, { waitUntil: "networkidle" });
  await shot(page, "desktop-community");
  await page.goto(`${BASE}/community/p_01`, { waitUntil: "networkidle" });
  await shot(page, "desktop-community-detail");
  await page.goto(`${BASE}/community/new`, { waitUntil: "networkidle" });
  await shot(page, "desktop-community-new");
  await page.goto(`${BASE}/community/user/u_chen`, { waitUntil: "networkidle" });
  await shot(page, "desktop-community-user");
  await desktop.close();

  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const adminPage = await adminContext.newPage();
  wireErrors(adminPage, "admin");
  await loginAs(adminPage, /管理员/);
  await adminPage.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await shot(adminPage, "desktop-admin", true);
  await adminPage.goto(`${BASE}/admin/reports`, { waitUntil: "networkidle" });
  await shot(adminPage, "desktop-admin-reports");
  await adminPage.goto(`${BASE}/admin/verifications`, { waitUntil: "networkidle" });
  await shot(adminPage, "desktop-admin-verifications");
  await adminPage.goto(`${BASE}/admin/community`, { waitUntil: "networkidle" });
  await shot(adminPage, "desktop-admin-community");
  await adminContext.close();

  const tablet = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 });
  const t = await tablet.newPage();
  wireErrors(t, "tablet");
  await t.goto(BASE, { waitUntil: "networkidle" });
  await shot(t, "tablet-home", true);
  await t.goto(`${BASE}/listings`, { waitUntil: "networkidle" });
  await shot(t, "tablet-listings");
  await t.goto(`${BASE}/listings/l_01`, { waitUntil: "networkidle" });
  await shot(t, "tablet-listing-detail");
  await loginAs(t, /买家/);
  await t.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  await shot(t, "tablet-orders");
  await t.goto(`${BASE}/messages/c_1`, { waitUntil: "networkidle" });
  await t.waitForTimeout(800);
  await shot(t, "tablet-chat");
  await t.goto(`${BASE}/community`, { waitUntil: "networkidle" });
  await shot(t, "tablet-community");
  await tablet.close();

  const mobile = await browser.newContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const m = await mobile.newPage();
  wireErrors(m, "mobile");
  await m.goto(BASE, { waitUntil: "networkidle" });
  await shot(m, "mobile-home", true);
  await m.goto(`${BASE}/listings`, { waitUntil: "networkidle" });
  await shot(m, "mobile-listings");
  await m.goto(`${BASE}/listings/l_01`, { waitUntil: "networkidle" });
  await shot(m, "mobile-listing-detail");
  await m.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await shot(m, "mobile-login");
  await loginAs(m, /买家/);
  await m.goto(`${BASE}/orders`, { waitUntil: "networkidle" });
  await shot(m, "mobile-orders");
  await m.goto(`${BASE}/messages/c_1`, { waitUntil: "networkidle" });
  await m.waitForTimeout(800);
  await shot(m, "mobile-chat");
  await m.goto(`${BASE}/sell`, { waitUntil: "networkidle" });
  await shot(m, "mobile-sell");
  await m.goto(`${BASE}/community`, { waitUntil: "networkidle" });
  await shot(m, "mobile-community");
  await m.goto(`${BASE}/community/p_01`, { waitUntil: "networkidle" });
  await shot(m, "mobile-community-detail");
  await m.goto(`${BASE}/community/new`, { waitUntil: "networkidle" });
  await shot(m, "mobile-community-new");
  await m.goto(`${BASE}/community/user/u_chen`, { waitUntil: "networkidle" });
  await shot(m, "mobile-community-user");
  await mobile.close();
} finally {
  await browser.close();
}

console.log("\nISSUES:");
if (issues.length === 0) console.log("none");
else for (const issue of issues) console.log("-", issue);
process.exit(issues.length > 0 ? 1 : 0);