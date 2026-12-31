import { expect, test } from "@playwright/test";
import { optimizerCatalog } from "../src/test/fixtures/equipment/optimizerScenario.js";

test("desktop home places recent builds below task cards", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Desktop layout is covered by Chromium.");
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: optimizerCatalog }));
    await page.setViewportSize({ width: 1800, height: 900 });
    await page.goto("/?ui=desktop");
    const intro = page.locator(".home-intro");
    const tasks = page.locator(".home-task");
    const recent = page.locator(".home-recent");
    await expect(tasks).toHaveCount(4);
    await expect(recent).toBeVisible();
    const [introBox, first, second, last, recentBox] = await Promise.all([
        intro.boundingBox(),
        tasks.nth(0).boundingBox(),
        tasks.nth(1).boundingBox(),
        tasks.nth(3).boundingBox(),
        recent.boundingBox(),
    ]);
    expect(introBox.x).toBeLessThan(80);
    expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    expect(Math.abs(second.y - first.y)).toBeLessThan(2);
    expect(Math.abs(recentBox.x - first.x)).toBeLessThan(2);
    expect(recentBox.y).toBeGreaterThanOrEqual(last.y + last.height);
    expect(Math.abs(recentBox.width - (second.x + second.width - first.x))).toBeLessThan(2);
    await expect(page.locator(".home-lead, .home-storage-note")).toHaveCount(0);
    await page.screenshot({ path: "../tmp/home-layout-updated.png" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        1800
    );
});
