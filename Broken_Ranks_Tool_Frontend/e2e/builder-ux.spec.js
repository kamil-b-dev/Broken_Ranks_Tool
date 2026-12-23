import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";
import { mobileDevice } from "./mobile-device";

const mockBuilder = async (page) => {
    const candidate = {
        ...builderCatalog.items[0],
        id: 101,
        name: "Hełm lepszy",
        tier: "XI",
        reqLevel: 40,
        stats: { Siła: 9 },
    };
    await page.route("**/api/initial-data", (route) =>
        route.fulfill({ json: { ...builderCatalog, items: [...builderCatalog.items, candidate] } })
    );
    await page.route("**/api/calculator/calculate", (route) => {
        const helmet = route.request().postDataJSON().slots.helmet;
        return route.fulfill({
            json: {
                stats: {
                    Siła: String(helmet?.itemId) === "101" ? 9 : 5,
                    CRITICAL_CHANCE: "2%",
                    MANA_REGEN: "5%",
                    STAMINA_REGEN: "5%",
                },
                drifCategories: {
                    CRITICAL_CHANCE: "OFFENSIVE",
                    MANA_REGEN: "UTILITY",
                    STAMINA_REGEN: "UTILITY",
                },
            },
        });
    });
};

test("desktop keeps direct equipment selection and catalog search without a duplicate picker", async ({
    page,
}) => {
    await mockBuilder(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/builder");
    const directSelect = page.getByLabel("Wybierz przedmiot dla slotu Hełm");
    await expect(directSelect).toBeVisible();
    await expect(page.getByRole("button", { name: "Szukaj i porównaj przedmioty" })).toHaveCount(0);
    await expect(page.locator(".item-preview")).toHaveCount(0);
    await directSelect.selectOption("1");
    await page.getByLabel("Wyszukaj przedmioty").fill("Hełm lepszy");
    await expect(
        page.locator(".database-result-row").filter({ hasText: "Hełm lepszy" })
    ).toBeVisible();
    await expect(directSelect).toHaveValue("1");
    await directSelect.selectOption("101");
    await expect(directSelect).toHaveValue("101");
    await expect(page.getByRole("button", { name: "Statystyki buildu", exact: true })).toHaveCount(
        0
    );
    await expect(page.getByRole("heading", { name: "Wynik buildu" })).toBeVisible();
    await page.getByRole("button", { name: "Przelicz statystyki", exact: true }).click();
    await page.getByRole("tab", { name: "Drify", exact: true }).click();
    const rows = page.locator(".stat-rows-with-drifs .stat-result-row");
    await expect(rows).toHaveCount(3);
    const borders = await rows.evaluateAll((elements) =>
        elements.map((row) => {
            const style = getComputedStyle(row);
            return {
                top: style.borderTopWidth,
                bottom: style.borderBottomWidth,
                color: style.borderTopColor,
            };
        })
    );
    for (const border of borders) {
        expect(border.top).toBe("1px");
        expect(border.bottom).toBe("1px");
        expect(border.color).not.toBe("rgba(0, 0, 0, 0)");
    }
    await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 1440);
});

test.describe("mobile slot navigation", () => {
    test.use(mobileDevice);
    test("moves between adjacent slots without traversing the overview and returns to it", async ({
        page,
    }) => {
        await mockBuilder(page);
        await page.goto("/builder");
        await page.getByRole("button", { name: "Edytuj slot: Hełm", exact: true }).tap();
        await expect(
            page.getByRole("heading", { name: "Hełm", exact: true, level: 1 })
        ).toBeVisible();
        await expect(page.locator(".item-preview")).toHaveCount(0);
        const next = page.getByRole("button", { name: /Następny slot/ });
        await next.tap();
        await expect(page).not.toHaveURL(/slot=helmet/);
        await page.goBack();
        await expect(
            page.getByRole("button", { name: "Edytuj slot: Hełm", exact: true })
        ).toBeVisible();
    });
});
