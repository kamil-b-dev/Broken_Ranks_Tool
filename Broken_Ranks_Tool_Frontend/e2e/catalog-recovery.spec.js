import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

for (const [ui, path] of [
    ["desktop", "/"],
    ["mobile", "/builder"],
]) {
    test(`recovers a failed catalog without losing the ${ui} draft`, async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem(
                "broken-ranks-tool.equipment-draft.v4",
                JSON.stringify({
                    version: 4,
                    value: {
                        requestData: {
                            slots: {
                                helmet: { itemId: 1, itemStars: 4, drifIds: [], drifLevels: {} },
                            },
                            characterStats: {},
                        },
                        characterConfig: null,
                        lockedSlots: [],
                        lockedDrifs: {},
                        backpack: [],
                    },
                })
            );
        });
        let requests = 0;
        await page.route("**/api/initial-data", (route) => {
            requests += 1;
            return route.fulfill(
                requests === 1
                    ? { status: 503, json: { message: "Dane chwilowo niedostępne" } }
                    : { json: builderCatalog }
            );
        });
        await page.goto(`${path}?ui=${ui}`);
        await expect(page.getByRole("alert")).toContainText("Dane chwilowo niedostępne");
        await page.getByRole("button", { name: "Spróbuj ponownie" }).click();
        await expect.poll(() => requests).toBe(2);
        await expect(page.getByRole("alert")).toHaveCount(0);
        if (ui === "desktop") {
            await page.getByRole("button", { name: "Kontynuuj build" }).click();
            await expect(page.getByLabel("Wybierz przedmiot dla slotu Hełm")).toHaveValue("1");
        } else {
            await page.getByRole("button", { name: "Edytuj slot: Hełm", exact: true }).click();
            await expect(page.getByRole("heading", { name: "Hełm podróżnika" })).toBeVisible();
        }
        expect(requests).toBe(2);
    });
}
