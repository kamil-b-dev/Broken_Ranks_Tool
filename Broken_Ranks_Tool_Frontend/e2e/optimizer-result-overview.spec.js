import { expect, test } from "@playwright/test";
import {
    optimizerBuild,
    optimizerCatalog,
} from "../src/test/fixtures/equipment/optimizerScenario.js";

const extraGoals = [
    ["DAMAGE_ENERGY", "Obrażenia energia"],
    ["DAMAGE_FIRE", "Obrażenia ogień"],
    ["DAMAGE_FROST", "Obrażenia zimno"],
    ["DAMAGE_PHYSICAL", "Obrażenia fizyczne"],
    ["HIT_CHANCE_MELEE", "Mod trafienia wręcz"],
    ["HIT_CHANCE_MENTAL", "Mod trafienia mentalnego"],
    ["MENTAL_DEFENSE_REDUCTION", "Przełamanie odporności na uroki"],
    ["CRITICAL_DAMAGE_CHANCE_REDUCTION", "Redukcja szansy otrzymania krytyka"],
    ["CRITICAL_DAMAGE_REDUCTION", "Redukcja obrażeń krytycznych"],
    ["CC_PROTECTION", "Odporność cc"],
    ["DEFENSE_MENTAL", "Obrona mentalna"],
    ["DOUBLE_DEFENSE_ROLL_CHANCE", "Podwójne losowanie obrony"],
    ["PASIVE_DAMAGE_REDUCTION", "Redukcja obrażeń biernych"],
    ["PERCENTAGE_DAMAGE_REDUCTION", "Redukcja procentowa"],
    ["DISPELL_CHANCE", "Szansa rozproszenia"],
    ["MANA_USAGE_REDUCTION", "Redukcja zużycia many"],
    ["MANA_STEAL", "Wyssanie many"],
    ["STAMINA_USAGE_REDUCTION", "Redukcja zużycia kondycji"],
];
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
].map(([statKey, bonusName], index) => ({
    statKey,
    bonusName,
    priority: 30 - index,
    minimumCount: 0,
    maximumCount: 12,
    placedCount: 2,
    calculatorValue: index === 3 ? "59.18%" : "60%",
    targetLabel: "60%",
    targetSatisfied: index !== 3,
}));

const denseGoals = extraGoals.map(([statKey, bonusName], index) => ({
    ...goals[0],
    statKey,
    bonusName,
    priority: index + 1,
}));

for (const goalCount of [12, 30])
    for (const viewport of [
        { width: 1024, height: 768 },
        { width: 1280, height: 720 },
        { width: 1366, height: 768 },
        { width: 1440, height: 900 },
        { width: 1920, height: 1080 },
    ]) {
        test(
            "desktop " + viewport.width + " with " + goalCount + " goals fits the report",
            async ({ page }) => {
                await page.setViewportSize(viewport);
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
                                settings: {
                                    mode: "BUILD_FROM_SCRATCH",
                                    configurationMode: "ADVANCED",
                                },
                                priorities: [
                                    { key: "CRITICAL_CHANCE", weight: 30, min: 0, max: 12 },
                                ],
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
                                warnings: ["Podwójny atak: 59,18% z 60%; brakuje 0,82 p.p."],
                                drifsPlaced: 24,
                                executionTimeSeconds: 1.87,
                                goalResults: [...goals, ...denseGoals].slice(0, goalCount),
                                nextVariants:
                                    goalCount === 12
                                        ? [
                                              {
                                                  main: true,
                                                  bonusName: "Wynik główny",
                                                  setup: optimizerBuild.requestData,
                                                  changeCount: 4,
                                                  changes: [
                                                      "helmet",
                                                      "boots",
                                                      "armor",
                                                      "weapon",
                                                  ].map((slotKey) => ({
                                                      slotKey,
                                                      itemName: "Przedmiot",
                                                      fromModifier: "Band",
                                                      fromLevel: 12,
                                                      toModifier: "Dur",
                                                      toLevel: 21,
                                                  })),
                                                  statChanges: [
                                                      {
                                                          statKey: "CRITICAL_CHANCE",
                                                          finalValue: "59%",
                                                          variantValue: "60%",
                                                      },
                                                      {
                                                          statKey: "DAMAGE_MAGIC",
                                                          finalValue: "50%",
                                                          variantValue: "60%",
                                                      },
                                                  ],
                                              },
                                              {
                                                  bonusName: "Podwójny atak",
                                                  finalValue: 59.18,
                                                  variantValue: 60,
                                                  gain: 0.82,
                                                  totalLoss: 1,
                                                  changeCount: 2,
                                              },
                                          ]
                                        : [],
                            },
                        },
                    })
                );
                await page.goto("/optimizer?ui=desktop");
                await page.getByRole("button", { name: /Uruchom optymalizację/i }).click();
                const report = page.locator(".optimizer-flow-result");
                const rows = report.locator(".optimizer-goal-row");
                await expect(rows).toHaveCount(goalCount);
                await expect(
                    report.getByRole("heading", { name: "Wynik", exact: true })
                ).toBeFocused();
                const dimensions = await report.evaluate((element) => {
                    const list = element.querySelector(".optimizer-goals-list");
                    const reportBounds = element.getBoundingClientRect();
                    return {
                        width: reportBounds.width,
                        listHeight: list.clientHeight,
                        listScrollHeight: list.scrollHeight,
                        bottom: reportBounds.bottom,
                        viewportWidth: innerWidth,
                        viewportHeight: innerHeight,
                    };
                });
                expect(dimensions.width).toBeGreaterThan(dimensions.viewportWidth * 0.9);
                expect(dimensions.listScrollHeight).toBeLessThanOrEqual(dimensions.listHeight + 1);
                expect(dimensions.bottom).toBeLessThanOrEqual(dimensions.viewportHeight);
                if (viewport.width === 1440 && goalCount === 12) {
                    await report
                        .getByRole("button", { name: "Archiwum wyników", exact: true })
                        .click();
                    await expect(
                        report.getByRole("button", { name: "Archiwum wyników", exact: true })
                    ).toHaveAttribute("aria-pressed", "true");
                    const response = page.waitForResponse("**/api/optimizer/drifs");
                    await page.getByRole("button", { name: /Optymalizuj ponownie/i }).click();
                    await response;
                    await expect(report.getByRole("button", { name: "Raport" })).toHaveAttribute(
                        "aria-pressed",
                        "true"
                    );
                    await expect(rows).toHaveCount(goalCount);
                }
            }
        );
    }
