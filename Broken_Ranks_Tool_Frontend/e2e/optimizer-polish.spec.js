import { expect, test } from "@playwright/test";
import {
    optimizerBuild,
    optimizerCatalog,
} from "../src/test/fixtures/equipment/optimizerScenario.js";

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
const catalog = {
    ...optimizerCatalog,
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
        ({ build, priorities }) => {
            localStorage.setItem(
                "broken-ranks-tool.equipment-draft.v3",
                JSON.stringify({ version: 3, value: { ...build, backpack: [] } })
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
        { build: optimizerBuild, priorities }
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
