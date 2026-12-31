import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("drif comparison keeps its header flush with the scroll viewport", async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
    await page.goto("/builder?ui=desktop");
    await page.getByRole("button", { name: /Zapisz lokalnie/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "Zapisano lokalnie" })).toBeVisible();

    await page.evaluate(() => {
        const key = "broken-ranks-tool.build-library.v1";
        const library = JSON.parse(localStorage.getItem(key));
        const first = library.builds[0];
        const categories = ["OFFENSIVE", "DEFENSIVE", "UTILITY"];
        first.stats = {};
        first.statSources = { drifCategories: {} };
        for (let index = 0; index < 24; index++) {
            const key = `TEST_DRIF_${index}`;
            first.stats[key] = index + 1;
            first.statSources.drifCategories[key] = categories[Math.floor(index / 8)];
        }
        const second = structuredClone(first);
        second.id = "comparison-second";
        second.name = "Build 2";
        for (const key of Object.keys(second.stats)) second.stats[key] += 1;
        library.builds.push(second);
        localStorage.setItem(key, JSON.stringify(library));
    });
    await page.goto("/builds?ui=desktop");
    const checks = page.getByRole("checkbox", { name: "Porównaj" });
    await checks.nth(0).check();
    await checks.nth(1).check();
    await page.getByRole("tab", { name: "Drify", exact: true }).click();

    const view = page.locator(".build-comparison-drif-view");
    const header = view.locator(".build-comparison-header");
    await expect(header).toBeAttached();
    await view.evaluate((element) => {
        const header = element.querySelector(".build-comparison-header");
        element.scrollTop +=
            header.getBoundingClientRect().top - element.getBoundingClientRect().top + 100;
    });
    await expect
        .poll(() =>
            view.evaluate((element) => {
                const header = element.querySelector(".build-comparison-header");
                return Math.round(
                    header.getBoundingClientRect().top -
                        element.getBoundingClientRect().top -
                        element.clientTop
                );
            })
        )
        .toBe(0);
});
