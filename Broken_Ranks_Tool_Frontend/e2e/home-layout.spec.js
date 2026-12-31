import { expect, test } from "@playwright/test";
import { optimizerCatalog } from "../src/test/fixtures/equipment/optimizerScenario.js";

test("desktop home keeps task cards on the left and the library beside them", async ({
    page,
    browserName,
}) => {
    test.skip(browserName !== "chromium", "Desktop layout is covered by Chromium.");
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: optimizerCatalog }));
    await page.setViewportSize({ width: 1800, height: 900 });
    await page.goto("/?ui=desktop");
    const intro = page.locator(".home-intro");
    const tasks = page.locator(".home-task");
    const recent = page.locator(".home-recent");
    await expect(tasks).toHaveCount(4);
    await expect(recent).toBeVisible();
    const [introBox, first, second, recentBox] = await Promise.all([
        intro.boundingBox(),
        tasks.nth(0).boundingBox(),
        tasks.nth(1).boundingBox(),
        recent.boundingBox(),
    ]);
    expect(introBox.x).toBeLessThan(80);
    expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    expect(Math.abs(second.y - first.y)).toBeLessThan(2);
    expect(recentBox.x).toBeGreaterThan(second.x + second.width - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        1800
    );
});
