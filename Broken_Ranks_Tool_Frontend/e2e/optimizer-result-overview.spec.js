import { expect, test } from "@playwright/test";
import {
    optimizerBuild,
    optimizerCatalog,
} from "../src/test/fixtures/equipment/optimizerScenario.js";

const goals = [
    ["DAMAGE_MAGIC", "Obrażenia magiczne"],
    ["HIT_CHANCE_RANGED", "Mod trafienia dystansowego"],
    ["CRITICAL_CHANCE", "Szansa kryt"],
    ["DOUBLE_ATTACK_CHANCE", "Podwójny atak"],
    ["DAMAGE_REDUCTION", "Redukcja obrażeń"],
    ["DOUBLE_HIT_ROLL_CHANCE", "Podwójne losowanie trafienia"],
    ["DEFENSE_MELEE", "Obrona wręcz"],
    ["DEFENSE_RANGE", "Obrona dystansowa"],
    ["MANA_REGEN", "Regen mana"],
    ["STAMINA_REGEN", "Regen kondycja"],
    ["DODGE_CHANCE", "Unik"],
    ["DAMAGE_REDUCTION_CHANCE", "Szansa redukcji obrażeń"],
].map(([statKey, bonusName]) => ({
    statKey,
    bonusName,
    priority: 25,
    minimumCount: 0,
    maximumCount: 12,
    placedCount: 4,
    calculatorValue: "59.18%",
    targetLabel: "60.00%",
}));

for (const width of [1280, 1440, 1800]) {
    test("desktop " + width + ": result and editors share a height", async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript((build) => {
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
                        priorities: [{ key: "CRITICAL_CHANCE", weight: 30, min: 0, max: 12 }],
                    },
                })
            );
        }, optimizerBuild);
        await page.route("**/api/initial-data", (route) =>
            route.fulfill({ json: optimizerCatalog })
        );
        await page.route("**/api/calculator/calculate", (route) =>
            route.fulfill({ json: { stats: {} } })
        );
        await page.route("**/api/optimizer/drifs", (route) =>
            route.fulfill({
                json: {
                    optimizedSetup: optimizerBuild.requestData,
                    calculationResult: { stats: {} },
                    summary: {
                        success: false,
                        outcome: "VALID_BUILD_SOFT_TARGETS_UNMET",
                        warnings: ["Podwójny atak: 59,18% z 60%"],
                        drifsPlaced: 24,
                        executionTimeSeconds: 1.87,
                        searchReport: { stopReason: "OPERATION_LIMIT", proofComplete: false },
                        goalResults: goals,
                        nextVariants: [{ main: true, bonusName: "Wynik główny", changeCount: 0 }],
                    },
                },
            })
        );
        await page.goto("/optimizer?ui=desktop");
        await page.getByRole("button", { name: /Uruchom optymalizację/i }).click();
        const report = page.locator(".optimizer-flow-result");
        await expect(report.locator(".optimizer-goal-row")).toHaveCount(goals.length);
        const table = report.getByRole("table", { name: "Realizacja celów" });
        await expect(table.getByRole("columnheader", { name: "Liczba drifów" })).toHaveCount(1);
        await expect(table.locator(".optimizer-goal-row").getByText("Liczba drifów")).toHaveCount(
            0
        );
        const variants = report.locator(".optimizer-variants-section");
        await expect(variants).toBeVisible();
        const metrics = await page.evaluate(() => {
            const box = (selector) => document.querySelector(selector).getBoundingClientRect();
            const result = box(".optimizer-flow-result");
            const goals = box(".optimizer-flow-goals");
            const bonus = box(".optimizer-bonus-column");
            const priority = box(".optimizer-priority-column");
            const rows = [...document.querySelectorAll(".optimizer-goal-row")];
            return {
                resultLeft: result.left,
                resultBottom: result.bottom,
                goalsRight: goals.right,
                goalsBottom: goals.bottom,
                bonusBottom: bonus.bottom,
                priorityBottom: priority.bottom,
                maxRowHeight: Math.max(...rows.map((row) => row.getBoundingClientRect().height)),
                goalsBottomBeforeVariants:
                    box(".optimizer-goals-section").bottom <=
                    box(".optimizer-variants-section").top + 1,
                documentWidth: document.documentElement.scrollWidth,
            };
        });
        expect(metrics.resultLeft).toBeGreaterThanOrEqual(metrics.goalsRight - 1);
        for (const bottom of [metrics.goalsBottom, metrics.bonusBottom, metrics.priorityBottom])
            expect(Math.abs(bottom - metrics.resultBottom), JSON.stringify(metrics)).toBeLessThan(
                5
            );
        expect(metrics.maxRowHeight, JSON.stringify(metrics)).toBeLessThan(70);
        expect(metrics.goalsBottomBeforeVariants).toBe(true);
        expect(metrics.documentWidth).toBeLessThanOrEqual(width);
        if (width === 1440) {
            await report.getByText("Szczegóły obliczeń", { exact: true }).click();
            await expect
                .poll(async () =>
                    page.evaluate(() => {
                        const bottom = (selector) =>
                            document.querySelector(selector).getBoundingClientRect().bottom;
                        return Math.abs(
                            bottom(".optimizer-flow-result") - bottom(".optimizer-flow-goals")
                        );
                    })
                )
                .toBeLessThan(2);
        }
    });
}
