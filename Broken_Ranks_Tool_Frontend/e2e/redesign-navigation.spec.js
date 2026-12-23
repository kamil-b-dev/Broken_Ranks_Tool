import { expect, test } from "./fixtures/test.js";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog.js";

const destinations = [
    ["/", "Strona główna", "Start"],
    ["/builder", "Kreator ekwipunku", "Kreator"],
    ["/optimizer", "Optymalizator drifów", "Optymalizator"],
    ["/progression-path", "Ścieżka rozwoju", "Rozwój — Ścieżka rozwoju"],
    ["/builds", /Buildy lokalne/, "Buildy"],
];

for (const [layout, width] of [
    ["desktop", 1024],
    ["desktop", 1440],
    ["mobile", 320],
    ["mobile", 390],
]) {
    test(`${layout} ${width}px exposes every workspace without a scrolling navigation bar`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
        await page.route("**/api/calculator/calculate", (route) =>
            route.fulfill({ json: { stats: {} } })
        );
        await page.goto(`/builder?ui=${layout}`);
        const navigation = page.getByRole("navigation", { name: "Główne widoki aplikacji" });
        for (const [path, desktop, mobile] of destinations) {
            const link = navigation.getByRole("link", {
                name: layout === "mobile" ? mobile : desktop,
                exact: true,
            });
            await expect(link).toBeVisible();
            await link.click();
            await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/" : path}(?:\\?.*)?$`));
            await expect(link).toHaveAttribute("aria-current", "page");
            await expect(page.locator("main#workspace-content")).toBeVisible();
            await expect(page.locator("#workspace-content")).toHaveCount(1);
            if (layout === "mobile") {
                await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
            }
            const outside = await navigation.getByRole("link").evaluateAll((links) =>
                links.some((item) => {
                    const rect = item.getBoundingClientRect();
                    return rect.left < -1 || rect.right > innerWidth + 1;
                })
            );
            expect(outside).toBe(false);
        }
    });
}
