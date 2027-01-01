import { expect, test } from "@playwright/test";
import {
    optimizerBuild,
    optimizerCatalog,
    optimizerResponse,
} from "../src/test/fixtures/equipment/optimizerScenario.js";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(
        (build) =>
            localStorage.setItem(
                "broken-ranks-tool.equipment-draft.v1",
                JSON.stringify({ version: 1, value: build })
            ),
        optimizerBuild
    );
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: optimizerCatalog }));
    await page.route("**/api/calculator/calculate", (route) =>
        route.fulfill({
            json: { stats: { CRITICAL_CHANCE: "44.39%", MANA_USAGE_REDUCTION: "-53.31%" } },
        })
    );
    await page.route("**/api/optimizer/drifs", (route) => {
        const advisory = route.request().postDataJSON().mode === "ADVISOR";
        const result = optimizerResponse(advisory);
        result.summary.outcome = advisory ? "VALID_BUILD" : "VALID_BUILD_SOFT_TARGETS_UNMET";
        if (advisory) result.advisorReport.stopReason = "STATE_LIMIT";
        else
            result.summary.searchReport = {
                stopReason: "OPERATION_LIMIT",
                evaluatedStates: 1234,
                verifiedStates: 56,
            };
        return route.fulfill({ json: result });
    });
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.goto("/optimizer?ui=desktop");
});

const assertLayout = async (page, width, advisory = false, reorganizing = false) => {
    await page.setViewportSize({ width, height: 1000 });
    const grid = page.locator(".optimizer-main-grid");
    const goals = page.locator(".optimizer-goals-column");
    const report = page.locator(".optimizer-info-column");
    await expect(goals).toBeVisible();
    await expect(report).toBeVisible();
    const [gridBox, goalsBox, reportBox] = await Promise.all([
        grid.boundingBox(),
        goals.boundingBox(),
        report.boundingBox(),
    ]);
    expect(gridBox.x + gridBox.width).toBeLessThanOrEqual(width);
    const gridOverflow = await grid.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return {
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            overflowing: [...element.querySelectorAll("*")]
                .filter((child) => child.getBoundingClientRect().right > bounds.right + 1)
                .slice(0, 12)
                .map((child) => ({
                    className: child.className,
                    right: Math.round(child.getBoundingClientRect().right - bounds.right),
                })),
        };
    });
    expect(
        gridOverflow.scrollWidth,
        JSON.stringify({ width, ...gridOverflow })
    ).toBeLessThanOrEqual(gridOverflow.clientWidth + 1);
    expect(goalsBox.width).toBeGreaterThanOrEqual(
        reorganizing && width >= 1280 ? 300 : advisory || reorganizing ? 380 : 512
    );
    if (advisory && width >= 1280) expect(reportBox.width).toBeLessThan(goalsBox.width);
    expect(reportBox.x + reportBox.width).toBeLessThanOrEqual(width);
    const rail = page.getByRole("complementary", { name: /Źródło i uruchomienie/ });
    const [railBox, goalZone, optionsZone, resultZone, settingsBox, locksBox] = await Promise.all([
        rail.boundingBox(),
        page.locator(".optimizer-flow-goals").boundingBox(),
        page.locator(".optimizer-flow-options").boundingBox(),
        page.locator(".optimizer-flow-result").boundingBox(),
        page.locator(".optimizer-flow-settings").boundingBox(),
        page.locator(".optimizer-lock-toolbar").boundingBox(),
    ]);
    const settingsAreStacked = await page
        .locator(".optimizer-flow-settings .optimizer-settings-options > label")
        .evaluateAll((labels) =>
            labels.every(
                (label, index) =>
                    index === 0 ||
                    label.getBoundingClientRect().top >=
                        labels[index - 1].getBoundingClientRect().bottom - 1
            )
        );
    expect(settingsAreStacked).toBe(true);
    const settingsFillWidth = await page
        .locator(".optimizer-flow-settings .optimizer-settings-options")
        .evaluateAll((groups) =>
            groups.every((group) =>
                [...group.querySelectorAll(":scope > label")].every(
                    (label) =>
                        Math.abs(
                            label.getBoundingClientRect().width -
                                group.getBoundingClientRect().width
                        ) < 2
                )
            )
        );
    expect(settingsFillWidth).toBe(true);
    const settingsStrip = page.locator(".optimizer-flow-settings .optimizer-settings-strip");
    if (await settingsStrip.count()) {
        const stripBox = await settingsStrip.boundingBox();
        expect(Math.abs(stripBox.width - settingsBox.width)).toBeLessThan(3);
    }
    if (reorganizing && width >= 1280) {
        expect(railBox.y + railBox.height).toBeLessThanOrEqual(goalZone.y + 1);
        expect(Math.abs(goalZone.y - optionsZone.y)).toBeLessThan(3);
        expect(Math.abs(goalZone.y - resultZone.y)).toBeLessThan(3);
        expect(goalZone.x + goalZone.width).toBeLessThanOrEqual(optionsZone.x + 1);
        expect(optionsZone.x + optionsZone.width).toBeLessThanOrEqual(resultZone.x + 1);
        expect(railBox.y + railBox.height).toBeLessThanOrEqual(locksBox.y + 1);
        const locksPanel = await page.locator(".optimizer-flow-reorganization-locks").boundingBox();
        expect(locksPanel.y + locksPanel.height).toBeLessThanOrEqual(goalZone.y + 1);
        expect(goalZone.y - (locksPanel.y + locksPanel.height)).toBeLessThan(30);
        const lockTables = await page.locator(".optimizer-lock-tables").boundingBox();
        expect(locksPanel.y + locksPanel.height - (lockTables.y + lockTables.height)).toBeLessThan(
            20
        );
        expect(locksBox.width).toBeGreaterThan(optionsZone.width + resultZone.width);
        expect(
            await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length)
        ).toBe(3);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
        ).toBe(true);
        return goalsBox.width;
    }
    expect(optionsZone.y + optionsZone.height).toBeLessThanOrEqual(railBox.y + 1);
    expect(railBox.y + railBox.height).toBeLessThanOrEqual(goalZone.y + 1);
    expect(settingsBox.y + settingsBox.height).toBeLessThanOrEqual(locksBox.y + 1);
    expect(Math.abs(settingsBox.x - locksBox.x)).toBeLessThan(3);
    expect(
        await grid.evaluate(
            (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length
        )
    ).toBe(width >= 1024 ? 2 : 1);
    if (width >= 1024) {
        expect(reportBox.width).toBeGreaterThanOrEqual(advisory || reorganizing ? 319 : 207);
        expect(resultZone.x).toBeGreaterThanOrEqual(goalZone.x + goalZone.width - 1);
        expect(Math.abs(resultZone.y - goalZone.y)).toBeLessThan(3);
        if (advisory || reorganizing) {
            expect(Math.abs(goalZone.width / resultZone.width - 1.5)).toBeLessThan(0.08);
        } else if (width >= 1440) {
            expect(resultZone.width).toBeLessThanOrEqual(513);
            expect(goalZone.width / resultZone.width).toBeGreaterThanOrEqual(1.9);
        } else if (width >= 1280) {
            expect(Math.abs(goalZone.width / resultZone.width - 2)).toBeLessThan(0.12);
        } else {
            expect(goalZone.width / resultZone.width).toBeGreaterThan(1.8);
        }
        if (!advisory && !reorganizing) {
            const [bonuses, priorities] = await Promise.all([
                page.locator(".optimizer-bonus-column").boundingBox(),
                page.locator(".optimizer-priority-column").boundingBox(),
            ]);
            expect(Math.abs(bonuses.width / priorities.width - 1 / 3)).toBeLessThan(0.08);
            if (width >= 1280 && width < 1440)
                expect(Math.abs(priorities.width / resultZone.width - 1.5)).toBeLessThan(0.18);
        }
    } else {
        expect(resultZone.y).toBeGreaterThanOrEqual(goalZone.y + goalZone.height - 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
        true
    );
    const disclosure = page.getByRole("button", { name: /Blokady (opcjonalne|i wykluczenia)/ });
    if ((await disclosure.getAttribute("aria-expanded")) === "true") {
        const region = page.getByRole("region", { name: "Blokady buildu" });
        await expect(region).toBeVisible();
        const tableArea = await region.boundingBox();
        expect(tableArea.width).toBeGreaterThan(optionsZone.width - 30);
        expect(tableArea.y).toBeGreaterThanOrEqual(settingsBox.y + settingsBox.height - 1);
    }
    return goalsBox.width;
};

test("advanced goals, constraints and report share the desktop workspace without overflow", async ({
    page,
}) => {
    await page.locator(".optimizer-bonus-card").filter({ hasText: "Szansa na krytyk" }).click();
    await page.getByText("Rozmiary drifów", { exact: true }).click();
    await page.getByLabel("Ogranicz SUBDRIF dla Szansa na krytyk").check();
    const disclosure = page.getByRole("button", { name: /Blokady opcjonalne/ });
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await disclosure.click();
    await expect(page.getByRole("region", { name: "Blokady buildu" })).toBeHidden();
    await disclosure.click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Blokady buildu" })).toBeVisible();
    const emptyWidths = new Map();
    for (const width of [1800, 1440, 1366, 1280, 1024]) {
        emptyWidths.set(width, await assertLayout(page, width));
        const overflowingControls = await page
            .locator(".optimizer-priority-column")
            .evaluate((column) => {
                const bounds = column.getBoundingClientRect();
                return [
                    ...column.querySelectorAll('input:not([type="file"]), button, summary'),
                ].flatMap((control) => {
                    const box = control.getBoundingClientRect();
                    return box.width === 0 || (box.left >= bounds.left && box.right <= bounds.right)
                        ? []
                        : [
                              {
                                  name: control.getAttribute("aria-label") || control.textContent,
                                  left: box.left,
                                  right: box.right,
                                  bounds: [bounds.left, bounds.right],
                              },
                          ];
                });
            });
        expect(overflowingControls, `Priority controls must fit at ${width}px`).toEqual([]);
    }
    await page.getByRole("button", { name: /^Uruchom optymalizację$/i }).click();
    await expect(page.locator(".optimizer-goal-row")).toBeVisible();
    for (const width of [1800, 1440, 1366, 1280, 1024]) {
        expect(await assertLayout(page, width)).toBeCloseTo(emptyWidths.get(width), 0);
        const row = page.locator(".optimizer-goal-row").first();
        await expect(row.locator(".optimizer-goal-target")).toBeVisible();
        await expect(row.locator(".optimizer-goal-status > span")).toBeVisible();
        expect(
            await row.evaluate((node) => {
                const result = node.querySelector(".optimizer-goal-value > span");
                const count = node.querySelector(".optimizer-goal-count > span");
                return (
                    parseFloat(getComputedStyle(result).fontSize) >
                    parseFloat(getComputedStyle(count).fontSize)
                );
            })
        ).toBe(true);
        await expect(page.locator(".optimizer-goal-tally")).toContainText(/0\/1/);
        if (width === 1800 || width === 1280)
            await page.screenshot({ path: `../tmp/optimizer-layout-${width}.png` });
    }
});

for (const mode of ["Doradca", "Reorganizacja"]) {
    test(`${mode}: settings expand without an inner scrollbar`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 650 });
        await page.getByRole("button", { name: mode, exact: true }).click();
        const settings = page.locator(".optimizer-flow-settings");
        await expect(settings).toBeVisible();
        const dimensions = await settings.evaluate((element) => ({
            overflow: getComputedStyle(element).overflowY,
            height: element.clientHeight,
            contentHeight: element.scrollHeight,
        }));
        expect(["visible", "clip"]).toContain(dimensions.overflow);
        expect(dimensions.contentHeight).toBeLessThanOrEqual(dimensions.height + 1);
    });
}

test("advisor goals and protection values fit without overlapping recommendations", async ({
    page,
}) => {
    await page.getByRole("button", { name: "Doradca", exact: true }).click();
    await page.getByLabel("Główny cel").selectOption("CRITICAL_CHANCE");
    const emptyWidths = new Map();
    for (const width of [1800, 1440, 1366, 1280, 1024]) {
        emptyWidths.set(width, await assertLayout(page, width, true));
        const readable = await page.locator(".advisor-modifier-row").evaluateAll((rows) =>
            rows.every((row) => {
                const [name, loss] = row.querySelectorAll("label");
                const labelBox = name.getBoundingClientRect();
                const lossBox = loss.getBoundingClientRect();
                const nameBox = name.querySelector("span").getBoundingClientRect();
                const valueBox = name.querySelector("b").getBoundingClientRect();
                return (
                    nameBox.right <= valueBox.left &&
                    (labelBox.right <= lossBox.left || labelBox.bottom <= lossBox.top) &&
                    row.scrollWidth <= row.clientWidth + 1
                );
            })
        );
        expect(readable).toBe(true);
    }
    await page.getByRole("button", { name: /^Analizuj build$/i }).click();
    const plan = page.getByLabel("Plan zmian");
    await expect(plan).toContainText("Przenieś SUBDRIF Szansa na krytyk 6");
    const result = page.locator(".optimizer-flow-result");
    expect(
        await result.evaluate((node) => {
            const plan = node.querySelector(".advisor-action-list");
            const comparison = node.querySelector(".optimizer-stat-change-list");
            const review = node.querySelector(".optimizer-goals-section");
            const apply = node.querySelector(".optimizer-apply-variant");
            return Boolean(
                plan &&
                comparison &&
                review &&
                apply &&
                plan.compareDocumentPosition(comparison) & Node.DOCUMENT_POSITION_FOLLOWING &&
                comparison.compareDocumentPosition(review) & Node.DOCUMENT_POSITION_FOLLOWING &&
                review.compareDocumentPosition(apply) & Node.DOCUMENT_POSITION_FOLLOWING
            );
        })
    ).toBe(true);
    for (const width of [1800, 1440, 1366, 1280, 1024]) {
        expect(await assertLayout(page, width, true)).toBeCloseTo(emptyWidths.get(width), 0);
        if (width === 1800 || width === 1280)
            await page.screenshot({ path: `../tmp/advisor-layout-${width}.png` });
    }
});

test("reorganization keeps operations, constraints and report side by side on wide screens", async ({
    page,
}) => {
    await page.getByRole("button", { name: "Reorganizacja", exact: true }).click();
    for (const width of [1800, 1440, 1366, 1280, 1024]) {
        await assertLayout(page, width, false, true);
        const operation = page.getByRole("group", { name: "Zadanie reorganizacji" });
        await expect(operation).toBeVisible();
        const box = await operation.boundingBox();
        expect(box.width).toBeGreaterThan(width >= 1280 ? 280 : 370);
        if (width === 1800)
            await page.screenshot({ path: "../tmp/reorganization-layout-1800.png" });
        await expect(page.getByLabel("Maksymalna liczba przełożeń")).toBeVisible();
        expect(
            await page
                .locator(".optimizer-flow-options")
                .getByLabel("Maksymalna liczba przełożeń")
                .count()
        ).toBe(1);
    }
});

test("available bonus names match advisor protected modifier typography", async ({ page }) => {
    const typography = (element) => {
        const style = getComputedStyle(element);
        return {
            family: style.fontFamily,
            size: style.fontSize,
            weight: style.fontWeight,
            lineHeight: style.lineHeight,
        };
    };
    const available = page.locator(".optimizer-bonus-card [data-modifier-category]").first();
    await expect(available).toBeVisible();
    const availableFont = await available.evaluate(typography);
    await page.getByRole("button", { name: "Doradca", exact: true }).click();
    const protectedName = page
        .locator(".advisor-modifier-row label:first-child [data-modifier-category]")
        .first();
    await expect(protectedName).toBeVisible();
    expect(availableFont).toEqual(await protectedName.evaluate(typography));
});
