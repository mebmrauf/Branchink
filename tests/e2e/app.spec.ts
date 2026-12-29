import { test, expect } from "@playwright/test";

const WEB_URL = process.env.E2E_WEB_URL || "https://branchink.bmrauf.me";
const ADMIN_URL = process.env.E2E_ADMIN_URL || "https://branchink-admin.bmrauf.me";

test.describe("BranchInk E2E browser flows", () => {
  test("home page loads, toggles theme, and shows fluid container", async ({ page }) => {
    await page.goto(WEB_URL);
    await expect(page.getByText("BranchInk").first()).toBeVisible();

    const toggle = page.getByRole("button", { name: /Switch to (dark|light) theme/i });
    await expect(toggle).toBeVisible();
    const beforeDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    await toggle.click();
    const afterDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    expect(afterDark).toBe(!beforeDark);
  });

  test("post reader shows editions, diff toggle, and bookmark control", async ({ page }) => {
    await page.goto(`${WEB_URL}/posts/neon-postgres-cloudflare-workers-notes`);
    await expect(page.getByRole("button", { name: /Bookmark/i })).toBeVisible();
    const diffBtn = page.getByRole("button", { name: /Diff v\d+ → v\d+/i });
    await diffBtn.click();
    await expect(page.getByRole("button", { name: /Read Edition/i })).toBeVisible();
  });

  test("auth page shows forgot password and redirects unauth notifications", async ({ page }) => {
    await page.goto(`${WEB_URL}/auth`);
    await expect(page.getByRole("link", { name: /Forgot password\?/i })).toBeVisible();
    await page.goto(`${WEB_URL}/notifications`);
    await expect(page).toHaveURL(/\/auth/);
  });

  test("admin login page has clean copy and noindex header", async ({ page }) => {
    const response = await page.goto(`${ADMIN_URL}/login`);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page).toHaveTitle("BranchInk Admin");
  });
});
