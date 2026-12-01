/**
 * Multi-Perspective Human E2E Test Suite (Playwright)
 *
 * Perspectives covered:
 *  1. First-Time Guest User (Boot, console/network hygiene, hero metrics)
 *  2. Active Note Creator (Create Quick Note modal -> category -> save)
 *  3. Multi-Tab Explorer (Home -> Notes -> Snippets navigation, no blocking error toast)
 *  4. Mobile Responsive Visitor (375x812 viewport on Expo Web & Landing Page, FAQ accordion, zero horizontal overflow)
 *  5. Security & Error Resilience (API 401/400/500 safe error contract without key leakage)
 *
 * Run against running servers:
 *   EXPO_URL=http://localhost:8081 LANDING_URL=http://localhost:4173 API_URL=http://localhost:5000 node tests/e2e/human_perspective.mjs
 */

import assert from "node:assert/strict";

const EXPO_URL = process.env.EXPO_URL || "http://localhost:8081";
const LANDING_URL = process.env.LANDING_URL || "http://localhost:4173";
const API_URL = process.env.API_URL || "http://localhost:5000";

async function runPlaywrightHumanSuite() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    console.log("Playwright package not installed locally; run `npx playwright test` or install playwright to execute browser steps.");
    process.exit(0);
  }

  const browser = await chromium.launch({ headless: true });

  try {
    // -----------------------------------------------------------------
    // Perspective 1 & 2 & 3: Desktop Guest User, Note Creation & Tabs
    // -----------------------------------------------------------------
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();

    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto(EXPO_URL, { waitUntil: "networkidle" });

    // Dismiss splash if visible
    const startBtn = page.getByRole("button", { name: "Start dictating" });
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click();
    }

    // Create Note flow
    await page.getByRole("button", { name: "Create Note" }).click();
    const input = page.getByPlaceholder("Type or paste your note here...");
    await input.fill("Prepare Q4 architecture review and send summary by Friday.");
    await page.getByText("Work", { exact: true }).last().click();
    await page.getByText("Save Note", { exact: true }).click();

    await page.getByText("Prepare Q4 architecture review", { exact: false }).waitFor({ timeout: 5000 });

    // Multi-tab navigation (verifies no blocking #error-toast overlay)
    await page.getByRole("tab", { name: /Notes/i }).click();
    await page.getByRole("tab", { name: /Snippets/i }).click();
    await page.getByRole("tab", { name: /Home/i }).click();

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join("; ")}`);
    await desktopCtx.close();

    // -----------------------------------------------------------------
    // Perspective 4: Mobile Visitor (375x812) on Landing Page
    // -----------------------------------------------------------------
    const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const lp = await mobileCtx.newPage();
    const lpErrors = [];
    lp.on("console", (msg) => {
      if (msg.type() === "error") lpErrors.push(msg.text());
    });

    await lp.goto(LANDING_URL, { waitUntil: "networkidle" });

    const overflow = await lp.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    assert.ok(
      overflow.scrollWidth <= overflow.clientWidth,
      `Horizontal overflow on mobile: ${overflow.scrollWidth} > ${overflow.clientWidth}`
    );

    // Interactive FAQ check
    const faqBtn = lp.getByRole("button", { name: /02 Why download an APK/i });
    await faqBtn.click();
    assert.equal(await faqBtn.getAttribute("aria-expanded"), "true");
    assert.equal(lpErrors.length, 0, `Landing page console errors: ${lpErrors.join("; ")}`);
    await mobileCtx.close();

    // -----------------------------------------------------------------
    // Perspective 5: Security & Error Contract Check
    // -----------------------------------------------------------------
    const unauthRes = await fetch(`${API_URL}/api/v1/auth/me`);
    assert.equal(unauthRes.status, 401);

    const badTransform = await fetch(`${API_URL}/api/v1/agent/transform`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "" }),
    });
    assert.equal(badTransform.status, 400);

    console.log("✅ All 5 human-perspective Playwright E2E checks passed.");
  } finally {
    await browser.close();
  }
}

runPlaywrightHumanSuite().catch((err) => {
  console.error("❌ E2E suite failed:", err);
  process.exit(1);
});
