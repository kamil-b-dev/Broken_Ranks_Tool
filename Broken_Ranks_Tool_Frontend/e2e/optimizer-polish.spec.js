import { expect, test } from "@playwright/test";
import {
    optimizerBuild,
    optimizerCatalog,
} from "../src/test/fixtures/equipment/optimizerScenario.js";
import { SLOTS } from "../src/shared/domain/equipment/equipmentSlots.js";

const bonusKeys = [
    "CRITICAL_CHANCE",
    "DAMAGE_MAGIC",
    "DAMAGE_PHYSICAL",
    "DOUBLE_HIT_ROLL_CHANCE",
    "DOUBLE_ATTACK_CHANCE",
    "HIT_CHANCE_MENTAL",
    "DAMAGE_REDUCTION",
    "DAMAGE_REDUCTION_CHANCE",
    "DODGE_CHANCE",
    "DEFENSE_MELEE",
    "MANA_USAGE_REDUCTION",
    "MANA_REGEN",
    "STAMINA_REGEN",
    "STAMINA_USAGE_REDUCTION",
];

const priorities = bonusKeys.map((key, index) => ({ key, weight: 30 - index, min: 0, max: 6 }));
const fullBuild = {
    ...optimizerBuild,
    requestData: {
        ...optimizerBuild.requestData,
        slots: Object.fromEntries(
            SLOTS.map((slot, index) => [
                slot.key,
                optimizerBuild.requestData.slots[slot.key] ?? {
                    itemId: catalogItem(index),
                    itemStars: 9,
                    drifIds: [60, 61, 62],
                    drifLevels: { 0: 6, 1: 6, 2: 6 },
                    orbIds: [],
                    orbLevels: [],
                },
            ])
        ),
    },
};
function catalogItem(index) {
    return optimizerCatalog.items[index].id;
}
const catalog = {
    ...optimizerCatalog,
    drifs: [
        ...optimizerCatalog.drifs,
        {
            id: 61,
            name: "Grod",
            bonusType: "DEFENSE_MELEE",
            category: "DEFENSIVE",
            size: "ARCYDRIF",
        },
        { id: 62, name: "Elen", bonusType: "MANA_REGEN", category: "UTILITY", size: "MAGNIDRIF" },
    ],
    gameRules: {
        ...optimizerCatalog.gameRules,
        drifBasePowers: {
            ...optimizerCatalog.gameRules.drifBasePowers,
            ...Object.fromEntries(bonusKeys.map((key) => [key, 3])),
        },
        bonusTranslations: {
            ...Object.fromEntries(bonusKeys.map((key) => [key, key.replaceAll("_", " ")])),
            ...optimizerCatalog.gameRules.bonusTranslations,
        },
        drifBonusCategories: {
            ...Object.fromEntries(
                bonusKeys.map((key, index) => [
                    key,
                    index < 6 ? "OFFENSIVE" : index < 10 ? "DEFENSIVE" : "UTILITY",
                ])
            ),
        },
    },
};

test.beforeEach(async ({ page }) => {
    await page.addInitScript(
        ({ build, fullBuild, priorities }) => {
            const selectedBuild = new URL(location.href).searchParams.has("fullLocks")
                ? fullBuild
                : build;
            localStorage.setItem(
                "broken-ranks-tool.equipment-draft.v3",
                JSON.stringify({ version: 3, value: { ...selectedBuild, backpack: [] } })
            );
            localStorage.setItem(
                "broken-ranks-tool.optimizer-draft.v1",
                JSON.stringify({
                    version: 1,
                    value: {
                        format: "broken-ranks-tool-optimizer-config",
                        version: 1,
                        settings: { mode: "BUILD_FROM_SCRATCH", configurationMode: "ADVANCED" },
                        priorities,
                    },
                })
            );
        },
        { build: optimizerBuild, fullBuild, priorities }
    );
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: catalog }));
    await page.route("**/api/calculator/calculate", (route) =>
        route.fulfill({ json: { stats: {} } })
    );
});

for (const layout of ["desktop", "mobile"]) {
    test(`${layout}: a long priority list scrolls locally and all workshop icons are visible`, async ({
        page,
    }) => {
        await page.setViewportSize(
            layout === "desktop" ? { width: 1440, height: 900 } : { width: 390, height: 844 }
        );
        await page.goto(`/optimizer?ui=${layout}`);
        const list = page.getByRole("region", { name: "Priorytety i limity" });
        await expect(list.locator(".optimizer-priority-card")).toHaveCount(priorities.length);
        const icons = page.locator(".optimizer-mode-navigation svg[data-mode-icon]");
        await expect(icons).toHaveCount(3);
        for (const icon of await icons.all()) {
            await expect(icon).toBeVisible();
            await expect(icon).toHaveAttribute("aria-hidden", "true");
        }
        const metrics = await list.evaluate((element) => ({
            viewport: innerHeight,
            height: element.clientHeight,
            content: element.scrollHeight,
            overflow: getComputedStyle(element).overflowY,
        }));
        expect(metrics.overflow).toBe("auto");
        expect(metrics.content).toBeGreaterThan(metrics.height + 5);
        expect(metrics.height).toBeLessThan(metrics.viewport * 0.65);
        await list.focus();
        await page.keyboard.press("End");
        await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
        await list.locator(".optimizer-priority-card").last().scrollIntoViewIfNeeded();
        await expect(list.locator(".optimizer-priority-card").last()).toBeInViewport();
        await expect(page.getByRole("heading", { name: "Priorytety i limity" })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
            await page.evaluate(() => innerWidth + 1)
        );
    });
}

test("all workspace titles and controls use the same equipment UI font", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const cases = [
        ["/builder?ui=desktop", ".character-level-control"],
        ["/builder?ui=desktop", ".gear-slot-editor .font-serif"],
        ["/optimizer?ui=desktop", ".optimizer-mode-choice-button strong"],
        ["/builds?ui=desktop", ".build-library-heading h2"],
        ["/progression-path?ui=desktop", ".progression-heading h1"],
        ["/?ui=desktop", "#home-workflows-title"],
    ];
    let expected;
    for (const [url, selector] of cases) {
        await page.goto(url);
        const target = page.locator(selector).first();
        await expect(target).toBeVisible();
        const families = await target.evaluate((element) => ({
            actual: getComputedStyle(element).fontFamily,
            body: getComputedStyle(document.body).fontFamily,
        }));
        expected ??= families.body;
        expect(families.body).toBe(expected);
        expect(families.actual).toBe(expected);
    }
});

test("equipment gold is the default text color in every workspace", async ({ page }) => {
    const gold = "rgb(228, 186, 112)";
    const cases = [
        ["/builder?ui=desktop", ".builder-theme .workbench-heading h2"],
        ["/optimizer?ui=desktop", ".optimizer-overview dd"],
        ["/builds?ui=desktop", ".library-backup-actions button"],
        ["/progression-path?ui=desktop", ".progression-source select"],
        ["/?ui=desktop", ".home-intro h2"],
        ["/builder?ui=mobile", ".mobile-builder .mobile-page-title h1"],
        ["/optimizer?ui=mobile", ".mobile-optimizer"],
        ["/builds?ui=mobile", ".build-library-theme"],
        ["/progression-path?ui=mobile", ".progression-source select"],
    ];
    for (const [url, selector] of cases) {
        const mobile = url.includes("ui=mobile");
        await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
        await page.goto(url);
        const target = page.locator(selector).first();
        await expect(target).toBeVisible();
        await expect(page.locator("body")).toHaveCSS("color", gold);
        await expect(target).toHaveCSS("color", gold);
    }
    await page.goto("/builder?ui=desktop");
    await page.locator(".builder-theme").evaluate((container) => {
        for (const [name, className] of [
            ["neutral", "text-stone-300"],
            ["muted", "text-stone-400"],
            ["offense", "text-red-400"],
            ["defense", "text-sky-400"],
            ["utility", "text-emerald-400"],
            ["background", "bg-stone-950"],
        ]) {
            const element = document.createElement("span");
            element.dataset.colorProbe = name;
            element.className = className;
            element.textContent = name;
            container.append(element);
        }
    });
    await expect(page.locator('[data-color-probe="neutral"]')).toHaveCSS("color", gold);
    await expect(page.locator('[data-color-probe="muted"]')).toHaveCSS(
        "color",
        "rgb(189, 166, 127)"
    );
    for (const name of ["offense", "defense", "utility"]) {
        await expect(page.locator(`[data-color-probe="${name}"]`)).not.toHaveCSS("color", gold);
    }
    expect(
        await page.locator('[data-color-probe="background"]').evaluate((element) => {
            const probe = document.createElement("span");
            probe.style.backgroundColor = "var(--color-stone-950)";
            element.append(probe);
            return (
                getComputedStyle(element).backgroundColor ===
                getComputedStyle(probe).backgroundColor
            );
        })
    ).toBe(true);
});

test("modifier names keep the result category colors across desktop and mobile", async ({
    page,
}) => {
    const categories = ["offensive", "defensive", "utility"];
    const expected = {};
    await page.route("**/api/calculator/calculate", (route) =>
        route.fulfill({
            json: {
                stats: { CRITICAL_CHANCE: "2%", DEFENSE_MELEE: "5%", MANA_REGEN: "10%" },
                drifCategories: {
                    CRITICAL_CHANCE: "OFFENSIVE",
                    DEFENSE_MELEE: "DEFENSIVE",
                    MANA_REGEN: "UTILITY",
                },
            },
        })
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/builder?ui=desktop");
    await page.getByRole("button", { name: "Przelicz statystyki", exact: true }).click();
    await page.getByRole("tab", { name: "Drify", exact: true }).click();
    for (const category of categories) {
        const name = page.locator(`.stat-name[data-modifier-category="${category}"]`).first();
        await expect(name).toBeVisible();
        const colors = await name.evaluate((element) => {
            const probe = document.createElement("span");
            const utility = {
                offensive: "text-red-400",
                defensive: "text-sky-400",
                utility: "text-emerald-400",
            };
            probe.className = utility[element.dataset.modifierCategory];
            element.append(probe);
            const result = {
                actual: getComputedStyle(element).color,
                expected: getComputedStyle(probe).color,
            };
            probe.remove();
            return result;
        });
        expect(colors.actual).toBe(colors.expected);
        expected[category] = colors.actual;
    }
    expect(new Set(Object.values(expected)).size).toBe(3);
    for (const layout of ["desktop", "mobile"]) {
        await page.setViewportSize({ width: layout === "desktop" ? 1440 : 390, height: 900 });
        await page.goto(`/optimizer?ui=${layout}`);
        for (const category of categories) {
            const name = page
                .locator(`.optimizer-priority-name[data-modifier-category="${category}"]`)
                .first();
            await expect(name).toBeVisible();
            await expect(name).toHaveCSS("color", expected[category]);
        }
    }
});

test("desktop locks start expanded in two full-width tables and retain their state", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1800, height: 900 });
    await page.goto("/optimizer?ui=desktop&fullLocks=1");
    const locks = page.getByRole("button", { name: /Blokady opcjonalne/ });
    const region = page.getByRole("region", { name: "Blokady buildu" });
    const tables = region.getByRole("table");
    await expect(locks).toHaveAttribute("aria-expanded", "true");
    await expect(region).toBeVisible();
    await expect(tables).toHaveCount(2);
    for (const table of await tables.all()) {
        await expect(table.getByRole("row")).toHaveCount(7);
    }

    for (const width of [1848, 1800, 1440, 1280, 1024]) {
        await page.setViewportSize({ width, height: 900 });

        const boxes = await Promise.all((await tables.all()).map((table) => table.boundingBox()));
        const rowHeights = await region
            .locator("tbody tr")
            .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
        expect(Math.max(...rowHeights) - Math.min(...rowHeights)).toBeLessThan(1);
        if (width >= 1280) {
            expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(1);
            expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width);
            const toolbar = await page.locator(".optimizer-lock-toolbar").boundingBox();
            const settings = await page.locator(".optimizer-settings-strip").first().boundingBox();
            expect(Math.abs(boxes[0].x - toolbar.x)).toBeLessThan(1);
            expect(Math.abs(boxes[1].x + boxes[1].width - toolbar.x - toolbar.width)).toBeLessThan(
                1
            );
            expect(Math.abs(settings.x + settings.width - toolbar.x - toolbar.width)).toBeLessThan(
                1
            );
            const geometry = await tables.evaluateAll((elements) =>
                elements.map((table) => {
                    const bounds = table.getBoundingClientRect();
                    return [...table.rows].map((row) => {
                        const rowBounds = row.getBoundingClientRect();
                        return {
                            top: rowBounds.top - bounds.top,
                            bottom: rowBounds.bottom - bounds.top,
                            cells: [...row.cells].map((cell) => {
                                const cellBounds = cell.getBoundingClientRect();
                                return {
                                    left: cellBounds.left - bounds.left,
                                    width: cellBounds.width,
                                };
                            }),
                        };
                    });
                })
            );
            geometry[0].forEach((left, rowIndex) => {
                const right = geometry[1][rowIndex];
                expect(Math.abs(left.top - right.top)).toBeLessThan(1);
                expect(Math.abs(left.bottom - right.bottom)).toBeLessThan(1);
                left.cells.forEach((cell, columnIndex) => {
                    expect(Math.abs(cell.left - right.cells[columnIndex].left)).toBeLessThan(1);
                    expect(Math.abs(cell.width - right.cells[columnIndex].width)).toBeLessThan(1);
                });
            });
        }
        expect(
            await region.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)
        ).toBe(true);
        await expect(
            region
                .getByText(catalog.gameRules.bonusTranslations.CRITICAL_CHANCE || "Band", {
                    exact: true,
                })
                .first()
        ).toBeVisible();
        await expect(
            region
                .getByText(catalog.gameRules.bonusTranslations.DEFENSE_MELEE || "Grod", {
                    exact: true,
                })
                .first()
        ).toBeVisible();
        await expect(
            region
                .getByText(catalog.gameRules.bonusTranslations.MANA_REGEN || "Elen", {
                    exact: true,
                })
                .first()
        ).toBeVisible();
    }

    await page.getByTitle("Zablokuj drif").first().click();
    await expect(locks).toContainText("(1)");
    await locks.click();
    await expect(region).toBeHidden();
    await locks.click();
    await expect(page.getByTitle("Odblokuj drif").first()).toHaveAttribute("aria-pressed", "true");
    await page.getByTitle("Odblokuj drif").first().click();
    await expect(locks).toContainText("(0)");
});

test("whole-slot and individual drif locks have distinct states", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/optimizer?ui=desktop&fullLocks=1");
    const row = page
        .locator(".optimizer-lock-table tbody tr")
        .filter({ hasText: "Zbroja podróżnika" });
    await row.getByTitle("Zablokuj drif").first().click();
    await row.getByRole("button", { name: "Zablokuj cały slot: Zbroja" }).click();
    await expect(row).toHaveClass(/is-slot-locked/);
    await expect(row.getByTitle("Zablokowany osobno i przez slot")).toBeDisabled();
    await expect(row.getByTitle("Zablokowany przez slot")).toHaveCount(2);
    await row.getByRole("button", { name: "Odblokuj slot: Zbroja" }).click();
    await expect(row).not.toHaveClass(/is-slot-locked/);
    await expect(row.getByTitle("Odblokuj drif")).toHaveAttribute("aria-pressed", "true");
    await expect(row.getByTitle("Zablokuj drif")).toHaveCount(2);
});
