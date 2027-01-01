import { selectOptimizerMode } from "./fixtures/optimizerMode.js";
import { expect, test } from "@playwright/test";
import { mobileDevice } from "./mobile-device";
import {
    optimizerBuild,
    optimizerCatalog,
} from "../src/test/fixtures/equipment/optimizerScenario.js";

test.use(mobileDevice);

const luminance = (color) => {
    const channels = color.slice(0, 3).map((value) => {
        const normalized = value / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
};

test("mobile dropdown options stay readable and selectable in every optimizer mode", async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.addInitScript(
        (build) =>
            localStorage.setItem(
                "broken-ranks-tool.equipment-draft.v3",
                JSON.stringify({ version: 3, value: { ...build, backpack: [] } })
            ),
        optimizerBuild
    );
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: optimizerCatalog }));
    await page.route("**/api/calculator/calculate", (route) =>
        route.fulfill({ json: { stats: { CRITICAL_CHANCE: "12%", MANA_USAGE_REDUCTION: "-10%" } } })
    );
    await page.goto("/optimizer?ui=mobile");
    const mode = page.getByRole("navigation", { name: "Tryb optymalizatora" });
    await mode.waitFor();
    for (const value of ["ADVANCED", "REORGANIZE", "ADVISOR"]) {
        await selectOptimizerMode(page, value);
        const task = {
            ADVANCED: "Od zera",
            REORGANIZE: "Reorganizacja",
            ADVISOR: "Doradca",
        }[value];
        await expect(mode.getByRole("button", { name: task, exact: true })).toHaveAttribute(
            "aria-current",
            "page"
        );
        // The advanced picker contains the category select now that task choices are buttons.
        if (value === "ADVANCED") {
            await page.getByRole("button", { name: "＋ Dodaj cel", exact: true }).click();
            await expect(page.getByLabel("Kategoria")).toBeVisible();
        } else if (value === "REORGANIZE") {
            await page.getByRole("button", { name: "Zwolnij miejsce", exact: true }).click();
            await expect(
                page.getByRole("combobox", { name: "Przedmiot", exact: true })
            ).toBeVisible();
        } else {
            await expect(page.getByLabel("Główny cel")).toBeVisible();
        }
        const options = await page
            .locator(".mobile-header select option, .mobile-optimizer select option")
            .evaluateAll((elements) =>
                elements.map((element) => {
                    // Computed colors may be RGB or modern CSS colors such as OKLCH.
                    const canvas = document.createElement("canvas");
                    canvas.width = canvas.height = 1;
                    const context = canvas.getContext("2d", { willReadFrequently: true });
                    const rgba = (color) => {
                        context.clearRect(0, 0, 1, 1);
                        context.fillStyle = color;
                        context.fillRect(0, 0, 1, 1);
                        return Array.from(context.getImageData(0, 0, 1, 1).data);
                    };
                    const style = getComputedStyle(element);
                    return {
                        label: element.textContent,
                        color: rgba(style.color),
                        background: rgba(style.backgroundColor),
                    };
                })
            );
        // The task chooser is no longer a select. Check all real dropdown options,
        // including the mode-specific control asserted above, not a fixed old total.
        expect(options.length).toBeGreaterThan(2);
        for (const option of options) {
            expect(
                option.background[3],
                `${value}: ${option.label} must have an opaque background`
            ).toBe(255);
            const foreground = luminance(option.color);
            const background = luminance(option.background);
            const contrast =
                (Math.max(foreground, background) + 0.05) /
                (Math.min(foreground, background) + 0.05);
            expect(contrast, `${value}: ${option.label} text contrast`).toBeGreaterThanOrEqual(4.5);
        }
        if (value === "ADVANCED")
            await page.getByRole("button", { name: "Zamknij wybór celu" }).click();
    }
    await page.getByLabel("Nazwy modów", { exact: true }).selectOption("DRIFS");
    await expect(page.getByLabel("Główny cel")).toContainText("Band");
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
});
