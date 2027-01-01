import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("drif statistics fit in compact panels with a sticky header", async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const labels = [
        "Mod trafienia dystansowego",
        "Mod trafienia mentalnego",
        "Mod trafienia wrecz",
        "Obrazenia energia",
        "Obrazenia ogien",
        "Obrazenia zimno",
        "Obrazenia magiczne",
        "Obrazenia fizyczne",
        "Podwojny atak",
        "Podwojne losowanie trafienia",
        "Przelamanie odpornosci uroki",
        "Odpornosc cc",
        "Odpornosc kryt",
        "Redukcja obrazen kryt",
        "Redukcja obrazen",
        "Szansa redukcji obrazen",
        "Obrona wrecz",
        "Obrona mentalna",
        "Obrona dystansowa",
        "Szansa unik",
        "Podwojne losowanie obrony",
        "Redukcja obrazen biernych",
        "Redukcja obrazen procentowych",
        "Szansa odczarowanie",
        "Regen mana",
        "Wyssanie many",
        "Zuzycie many",
        "Regen kondycja",
        "Zuzycie kondy",
    ];
    const catalog = {
        ...builderCatalog,
        drifs: [
            ...builderCatalog.drifs,
            ...labels.map((_, index) => ({
                id: 1000 + index,
                name: `Drif ${index + 1}`,
                bonusType: `TEST_DRIF_${index}`,
                category: index < 11 ? "OFFENSIVE" : index < 23 ? "DEFENSIVE" : "UTILITY",
                size: ["SUBDRIF", "BIDRIF", "MAGNIDRIF", "ARCYDRIF"][index % 4],
            })),
        ],
        gameRules: {
            ...builderCatalog.gameRules,
            bonusTranslations: {
                ...builderCatalog.gameRules.bonusTranslations,
                ...Object.fromEntries(labels.map((label, index) => [`TEST_DRIF_${index}`, label])),
            },
        },
    };
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: catalog }));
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
            cape: {
                itemId: 3,
                drifIds: Array.from({ length: 29 }, (_, index) => 1000 + index),
                drifLevels: Object.fromEntries(
                    Array.from({ length: 29 }, (_, index) => [index, 21])
                ),
            },
        };
        first.stats = {};
        first.statSources = { drifCategories: {} };
        for (let index = 0; index < 29; index++) {
            const key = `TEST_DRIF_${index}`;
            first.stats[key] = index + 1;
            first.statSources.drifCategories[key] =
                index < 11 ? categories[0] : index < 23 ? categories[1] : categories[2];
        }
        first.stats.CRITICAL_CHANCE = 1;
        first.statSources.drifCategories.CRITICAL_CHANCE = "OFFENSIVE";
        const second = structuredClone(first);
        second.id = "comparison-second";
        second.name = "Build 2";
        delete second.payload.build.requestData.slots.helmet;
        delete second.payload.build.requestData.slots.cape;
        for (const key of Object.keys(second.stats)) second.stats[key] += 1;
        const third = structuredClone(second);
        third.id = "comparison-third";
        third.name = "Build 3";
        for (const key of Object.keys(third.stats)) third.stats[key] += 1;
        library.builds.push(second, third);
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
    const profile = view.locator(".build-drif-profile");
    await expect(profile.locator(".build-drif-profile-build-heading")).toHaveCount(2);
    await expect(profile.locator(".build-drif-profile-metric-labels")).toHaveCount(2);
    await expect(profile.locator(".build-drif-profile-cell")).toHaveCount(6);
    await expect(profile.locator(".build-drif-profile-sizes > span")).toHaveCount(24);
    await expect
        .poll(() => profile.evaluate((element) => element.scrollWidth <= element.clientWidth + 1))
        .toBe(true);
    const commonTable = view.locator(".build-drif-common .build-drif-composition-table");
    const uniqueTable = view.locator(".build-drif-unique .build-drif-composition-table");
    const sharedMod = commonTable.locator('[data-modifier="CRITICAL_CHANCE"]');
    await expect(sharedMod.getByText("S ×1", { exact: true })).toHaveCount(2);
    await expect(sharedMod.getByText("Szansa na krytyk", { exact: true })).toBeVisible();
    await expect(sharedMod.getByText("Band", { exact: true })).toHaveCount(0);
    await expect(uniqueTable.locator(".build-drif-modifier-row")).toHaveCount(30);
    const uniqueMod = uniqueTable.locator('[data-modifier="TEST_DRIF_0"]');
    await expect(uniqueMod.getByText("S ×1", { exact: true })).toHaveCount(1);
    await expect(uniqueMod.getByText("×0", { exact: true })).toHaveCount(1);
    for (const section of [commonTable, uniqueTable]) {
        await expect(section).not.toContainText("podręcznika");
    }
    const table = view.locator(":scope > .build-comparison-table.is-compact");
    await expect(table.locator(".build-comparison-label")).toHaveCount(30);
    const rankedRow = table.locator(".build-comparison-row").filter({
        has: page.locator(".build-comparison-label", { hasText: "Mod trafienia dystansowego" }),
    });
    await expect(rankedRow.locator(".is-stat-worst")).toHaveCount(1);
    await expect(rankedRow.locator(".is-stat-best")).toHaveCount(1);
    const backgrounds = await rankedRow
        .locator(".build-comparison-stat-value")
        .evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).backgroundImage));
    expect(new Set(backgrounds).size).toBe(2);
    const panels = table.locator(".build-comparison-compact-panel");
    await expect(panels).toHaveCount(3);
    for (const [index, category] of ["offensive", "defensive", "utility"].entries()) {
        await expect(panels.nth(index).locator(".build-comparison-stat-section")).toHaveAttribute(
            "data-category",
            category
        );
    }
    await expect
        .poll(() =>
            table
                .locator(".build-comparison-compact-panels")
                .evaluate(
                    (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length
                )
        )
        .toBe(3);
    await expect
        .poll(() =>
            table.evaluate((element) => {
                const viewport = element.closest(".build-comparison-drif-view");
                return {
                    fitsVertically:
                        element.getBoundingClientRect().bottom <=
                        viewport.getBoundingClientRect().bottom,
                    fitsHorizontally: element.scrollWidth <= element.clientWidth + 1,
                    categoryPanels:
                        element.querySelectorAll(".build-comparison-compact-panel").length === 3,
                };
            })
        )
        .toEqual({ fitsVertically: true, fitsHorizontally: true, categoryPanels: true });
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect
        .poll(() =>
            profile
                .locator(".build-drif-profile-cell")
                .evaluateAll((cells) =>
                    cells.every((cell) => cell.scrollWidth <= cell.clientWidth + 1)
                )
        )
        .toBe(true);
    await expect
        .poll(() =>
            table.evaluate((element) => {
                const viewport = element.closest(".build-comparison-drif-view");
                return (
                    element.getBoundingClientRect().bottom <=
                        viewport.getBoundingClientRect().bottom &&
                    element.scrollWidth <= element.clientWidth + 1
                );
            })
        )
        .toBe(true);
    await page.setViewportSize({ width: 1600, height: 900 });
    const statRow = table.locator(".build-comparison-row").filter({
        has: page.getByText("Szansa na krytyk", { selector: ".build-comparison-label" }),
    });
    await expect(statRow.locator(".build-comparison-drif-sources")).toHaveCount(2);
    await expect(statRow.getByText(/Band/)).toHaveCount(0);
    await expect(statRow).not.toContainText("podręcznika");
    await expect(statRow).toContainText("poz. 1");
    const header = table.locator(".build-comparison-header").first();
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
    await checks.nth(2).check();
    await expect(rankedRow.locator(".build-comparison-stat-value")).toHaveCount(3);
    const threeBackgrounds = await rankedRow
        .locator(".build-comparison-stat-value")
        .evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).backgroundImage));
    expect(new Set(threeBackgrounds).size).toBe(3);
    await expect
        .poll(() =>
            profile
                .locator(".build-drif-profile-cell")
                .evaluateAll((cells) =>
                    cells.every((cell) => cell.scrollWidth <= cell.clientWidth + 1)
                )
        )
        .toBe(true);
    await expect(
        uniqueTable.locator(".build-drif-modifier-row").first().locator(":scope > div")
    ).toHaveCount(3);
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect
        .poll(() =>
            profile
                .locator(".build-drif-profile-cell")
                .evaluateAll((cells) =>
                    cells.every((cell) => cell.scrollWidth <= cell.clientWidth + 1)
                )
        )
        .toBe(true);
    await view.evaluate((element) => {
        element.scrollTop = 0;
    });
    await expect(table.locator(".build-comparison-label")).toHaveCount(30);
    await expect
        .poll(() =>
            table.evaluate((element) => {
                const viewport = element.closest(".build-comparison-drif-view");
                return (
                    element.getBoundingClientRect().bottom <=
                        viewport.getBoundingClientRect().bottom &&
                    element.scrollWidth <= element.clientWidth + 1
                );
            })
        )
        .toBe(true);
    const nameSetting = page.getByRole("combobox", { name: "Nazwy modów" });
    await nameSetting.selectOption("DRIFS");
    await expect(commonTable.getByText("Band", { exact: true })).toBeVisible();
    await expect(table.getByText("Band", { exact: true })).toBeVisible();
    await expect(table.getByText("Szansa na krytyk", { exact: true })).toHaveCount(0);
    await expect(commonTable.getByText("Szansa na krytyk", { exact: true })).toHaveCount(0);
    await expect(uniqueTable.getByText("Drif 1", { exact: true })).toBeVisible();
    await expect(uniqueTable.getByText("Mod trafienia dystansowego", { exact: true })).toHaveCount(
        0
    );
    await nameSetting.selectOption("MODIFIERS");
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
    await expect
        .poll(() => profile.evaluate((element) => element.scrollWidth <= element.clientWidth + 1))
        .toBe(true);
    await expect
        .poll(() =>
            table
                .locator(".build-comparison-compact-panels")
                .evaluate(
                    (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length
                )
        )
        .toBe(1);
});
