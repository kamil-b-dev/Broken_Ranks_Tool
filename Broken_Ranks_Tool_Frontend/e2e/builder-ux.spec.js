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
            json: { stats: { Siła: String(helmet?.itemId) === "101" ? 9 : 5 } },
        });
    });
};

test("desktop compares a filtered candidate and changes equipment only after confirmation", async ({
    page,
}) => {
    await mockBuilder(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/builder");
    const directSelect = page.getByLabel("Wybierz przedmiot dla slotu Hełm");
    await expect(directSelect).toBeVisible();
    await directSelect.selectOption("1");
    await page.getByRole("button", { name: "Szukaj i porównaj przedmioty" }).click();
    const dialog = page.getByRole("dialog", { name: /Hełm/ });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Tier").selectOption("XI");
    await dialog.getByLabel("Poziom maksymalny").selectOption("40");
    await dialog.getByRole("button", { name: /Hełm lepszy/ }).click();
    await dialog.getByRole("button", { name: "Sprawdź zmianę" }).click();
    await expect(dialog.getByText(/5 → 9/)).toBeVisible();
    await expect(directSelect).toHaveValue("1");
    await dialog.getByRole("button", { name: "Wybierz przedmiot", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(directSelect).toHaveValue("101");
    await page.getByRole("button", { name: "Statystyki buildu", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Wynik buildu" })).toBeVisible();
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
        const next = page.getByRole("button", { name: /Następny slot/ });
        await next.tap();
        await expect(page).not.toHaveURL(/slot=helmet/);
        await page.goBack();
        await expect(
            page.getByRole("button", { name: "Edytuj slot: Hełm", exact: true })
        ).toBeVisible();
    });
});
