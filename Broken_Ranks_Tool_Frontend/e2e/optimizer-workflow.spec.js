import { expect, test } from "./fixtures/test.js";
import { readFile } from "node:fs/promises";
import {
    optimizerBuild,
    optimizerCatalog,
    optimizerResponse,
} from "../src/test/fixtures/equipment/optimizerScenario.js";
import { selectOptimizerMode } from "./fixtures/optimizerMode.js";

for (const [layout, width] of [
    ["desktop", 1440],
    ["mobile", 320],
]) {
    test(`${layout} can recover an unsupported optimizer draft`, async ({ page }) => {
        const key = "broken-ranks-tool.optimizer-draft.v1";
        const raw = JSON.stringify({ version: 1, value: { format: "future", version: 99 } });
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
        await page.route("**/api/initial-data", (route) =>
            route.fulfill({ json: optimizerCatalog })
        );
        await page.goto(`/optimizer?ui=${layout}`);
        await expect(
            page.getByText("Nie udało się odczytać poprzedniego szkicu optymalizatora.")
        ).toBeVisible();
        await expect
            .poll(() =>
                page.evaluate((key) => {
                    const backup = Object.keys(localStorage).find((entry) =>
                        entry.startsWith(`${key}.recovery`)
                    );
                    return backup ? localStorage.getItem(backup) : null;
                }, key)
            )
            .toBe(raw);
        const downloaded = page.waitForEvent("download");
        await page.getByRole("button", { name: "Pobierz oryginalny szkic optymalizatora" }).click();
        expect(await readFile(await (await downloaded).path(), "utf8")).toBe(raw);
    });

    test(`${layout} separates tasks from configuration and result, with inline optional controls`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(
            (build) =>
                localStorage.setItem(
                    "broken-ranks-tool.equipment-draft.v1",
                    JSON.stringify({ version: 1, value: build })
                ),
            optimizerBuild
        );
        await page.route("**/api/initial-data", (route) =>
            route.fulfill({ json: optimizerCatalog })
        );
        await page.route("**/api/calculator/calculate", (route) =>
            route.fulfill({
                json: { stats: { CRITICAL_CHANCE: "12%", MANA_USAGE_REDUCTION: "-10%" } },
            })
        );
        let captured;
        await page.route("**/api/optimizer/drifs", (route) => {
            captured = route.request().postDataJSON();
            return route.fulfill({ json: optimizerResponse(true) });
        });
        await page.goto(`/optimizer?ui=${layout}`);
        const tasks = page.getByRole("navigation", { name: "Tryb optymalizatora" });
        await expect(tasks.getByRole("button")).toHaveCount(3);
        await selectOptimizerMode(page, "ADVANCED");
        await expect(
            page.getByRole("heading", { name: "Zdefiniuj build, który chcesz uzyskać" })
        ).toBeVisible();
        await selectOptimizerMode(page, "REORGANIZE");
        await expect(
            page.getByRole("heading", { name: "Wybierz operację na kamieniach" })
        ).toBeVisible();
        await expect(
            page.getByRole("group", { name: "Zadanie reorganizacji" }).getByRole("button")
        ).toHaveCount(3);
        await selectOptimizerMode(page, "ADVISOR");
        await expect(
            page.getByRole("heading", { name: "Wybierz, co chcesz poprawić" })
        ).toBeVisible();
        const goal = page.getByLabel("Główny cel");
        await goal.selectOption("CRITICAL_CHANCE");
        if (layout === "mobile") {
            await page.getByRole("button", { name: "Ustaw dozwolone zmiany", exact: true }).click();
            await expect(page.getByLabel("Maksymalna ilość działań")).toBeVisible();
            await expect(goal).toBeVisible();
            await page.getByRole("button", { name: "Ustaw blokady buildu", exact: true }).click();
        } else {
            await expect(page.getByLabel("Maksymalna ilość działań")).toBeVisible();
            const locks = page.getByRole("button", { name: /Blokady i wykluczenia/ });
            await expect(locks).toHaveAttribute("aria-expanded", "true");
            await locks.click();
            await expect(locks).toHaveAttribute("aria-expanded", "false");
            await locks.click();
            await expect(locks).toHaveAttribute("aria-expanded", "true");
        }
        await expect(page.getByRole("region", { name: "Blokady buildu" })).toBeVisible();
        await expect(goal).toHaveValue("CRITICAL_CHANCE");
        await page.getByRole("button", { name: /^Analizuj build$/i }).click();
        await expect.poll(() => captured?.advisor?.goal).toBe("CRITICAL_CHANCE");
        await expect(
            page.getByRole("button", { name: /Wróć do kreatora|Edytuj ekwipunek/ })
        ).toHaveCount(0);
        await expect(page.locator(".optimizer-flow-jump")).toHaveCount(0);
        if (layout === "mobile") {
            await page.getByRole("button", { name: "Pokaż wynik →" }).click();
            await expect(page.getByRole("heading", { name: "Wynik", exact: true })).toBeFocused();
        }
        await expect(page.getByLabel("Plan zmian")).toBeVisible();
        if (layout === "mobile") {
            await expect(goal).toHaveCount(0);
            await page
                .getByRole("navigation", { name: "Sekcje optymalizatora" })
                .getByRole("button", { name: "Cel i ochrony" })
                .click();
        }
        await expect(goal).toHaveValue("CRITICAL_CHANCE");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true
        );
    });
}
