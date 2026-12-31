import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("drif comparison shows locations in a full-height panel with a sticky header", async ({
    page,
}) => {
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
        first.payload.build.requestData.slots = {
            helmet: { itemId: 1, drifIds: [60], drifLevels: { 0: 1 } },
            armor: { itemId: 2, drifIds: [60], drifLevels: { 0: 1 } },
        };
        first.stats = {};
        first.statSources = { drifCategories: {} };
        for (let index = 0; index < 24; index++) {
            const key = `TEST_DRIF_${index}`;
            first.stats[key] = index + 1;
            first.statSources.drifCategories[key] = categories[Math.floor(index / 8)];
        }
        first.stats.CRITICAL_CHANCE = 1;
        first.statSources.drifCategories.CRITICAL_CHANCE = "OFFENSIVE";
        const second = structuredClone(first);
        second.id = "comparison-second";
        second.name = "Build 2";
        delete second.payload.build.requestData.slots.helmet;
        for (const key of Object.keys(second.stats)) second.stats[key] += 1;
        library.builds.push(second);
        localStorage.setItem(key, JSON.stringify(library));
    });
    await page.goto("/builds?ui=desktop");
    const checks = page.getByRole("checkbox", { name: "Porównaj" });
    await checks.nth(0).check();
    await checks.nth(1).check();
    await page.getByRole("tab", { name: "Drify", exact: true }).click();

    const workspace = page.locator(".build-comparison-workspace");
    await expect
        .poll(() =>
            workspace.evaluate((element) =>
                Math.abs(Math.round(element.getBoundingClientRect().top))
            )
        )
        .toBe(16);
    await expect
        .poll(() =>
            workspace.evaluate((element) => Math.round(element.getBoundingClientRect().bottom))
        )
        .toBe(900 - 16);
    const listPanel = page.locator(".build-library-list-panel");
    await expect
        .poll(() =>
            listPanel.evaluate((element) =>
                Math.abs(Math.round(element.getBoundingClientRect().top))
            )
        )
        .toBe(16);
    const view = page.locator(".build-comparison-drif-view");
    await expect
        .poll(() => view.evaluate((element) => Math.round(element.getBoundingClientRect().bottom)))
        .toBe(900 - 16);
    await expect(view.locator(".build-drif-common .build-drif-location-list li")).toHaveCount(2);
    await expect(view.locator(".build-drif-common").getByText(/^Zbroja/)).toHaveCount(2);
    await expect(view.locator(".build-drif-unique").getByText(/^He/)).toHaveCount(1);
    const statRow = view.locator(".build-comparison-row").filter({
        has: page.getByText("Szansa na krytyk", { selector: ".build-comparison-label" }),
    });
    await expect(statRow.locator(".build-comparison-drif-sources")).toHaveCount(2);
    await expect(statRow.getByText(/Band/)).toHaveCount(2);
    await expect(statRow).not.toContainText("podręcznika");
    await expect(statRow).toContainText("poz. 1");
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
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/builds?ui=mobile");
    await checks.nth(0).check();
    await checks.nth(1).check();
    await page.getByRole("tab", { name: "Drify", exact: true }).click();
    await expect
        .poll(() =>
            workspace.evaluate((element) =>
                Math.abs(Math.round(element.getBoundingClientRect().top))
            )
        )
        .toBe(0);
    await expect
        .poll(() =>
            workspace.evaluate((element) => Math.round(element.getBoundingClientRect().bottom))
        )
        .toBe(812 - 80);
});
