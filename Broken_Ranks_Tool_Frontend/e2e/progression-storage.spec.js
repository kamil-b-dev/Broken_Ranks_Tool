import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

const PROJECT_KEY = "broken-ranks-tool-progression-path.v3";
const PROGRESS_KEY = "broken-ranks-tool.progression-progress.v1";

test("a stale planner tab cannot overwrite a newer project", async ({ page, context }) => {
    await context.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
    await page.goto("/progression-path?ui=desktop");
    await expect(page.getByText("Dodatkowe ustawienia")).toBeVisible();
    await expect
        .poll(() => page.evaluate((key) => localStorage.getItem(key), PROJECT_KEY))
        .not.toBeNull();

    const second = await context.newPage();
    await second.goto("/progression-path?ui=desktop");
    await page.getByText("Dodatkowe ustawienia").click();
    await second.getByText("Dodatkowe ustawienia").click();
    await page.getByLabel("Równomierny rozwój statystyk").check();
    await expect
        .poll(() =>
            page.evaluate(
                (key) => JSON.parse(localStorage.getItem(key)).project.balanceStats,
                PROJECT_KEY
            )
        )
        .toBe(true);

    const gap = second.getByLabel("Pomijaj zmianę ekwipunku co X poziom");
    await gap.fill("20");
    await gap.press("Tab");
    await expect(
        second.getByRole("status").filter({ hasText: "Projekt zmienił się w innej karcie" })
    ).toBeVisible();
    const saved = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)).project,
        PROJECT_KEY
    );
    expect(saved.balanceStats).toBe(true);
    expect(saved.minItemLevelGap).toBe(0);
    await expect(gap).toHaveValue("20");
    await expect(second.getByRole("button", { name: "Pobierz projekt" })).toBeEnabled();
});

test("a stale planner tab cannot overwrite newer progress", async ({ page, context }) => {
    const report = {
        stages: [20, 140].map((level) => ({
            stage: {
                id: String(level),
                characterLevel: level,
                equipment: { slots: {}, characterStats: {} },
            },
            actions: [],
            orbActions: [],
            equipmentChanges: [],
            calculation: { stats: {} },
        })),
        warnings: [],
        remainingDrifs: [],
        resSlots: [],
    };
    await context.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
    await context.route("**/api/progression-path/plan", (route) => route.fulfill({ json: report }));
    await page.goto("/progression-path?ui=desktop");
    const second = await context.newPage();
    await second.goto("/progression-path?ui=desktop");
    for (const tab of [page, second]) {
        await tab.getByLabel("Docelowy build").selectOption("current");
        await tab.getByRole("button", { name: "Zaplanuj ścieżkę" }).click();
        await expect(tab.getByRole("checkbox", { name: "Poziom 20 wykonany" })).toBeVisible();
    }

    await page.getByRole("checkbox", { name: "Poziom 20 wykonany" }).check();
    await expect
        .poll(() =>
            page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.completed, PROGRESS_KEY)
        )
        .toEqual([20]);
    await second.getByRole("checkbox", { name: "Poziom 140 wykonany" }).check();
    await expect(second.getByRole("alert")).toContainText("Postęp zmienił się w innej karcie");
    await expect(second.getByRole("checkbox", { name: "Poziom 140 wykonany" })).toBeChecked();
    expect(
        await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).completed, PROGRESS_KEY)
    ).toEqual([20]);
});
