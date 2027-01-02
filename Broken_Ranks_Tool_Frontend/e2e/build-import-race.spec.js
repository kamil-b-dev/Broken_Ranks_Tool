import { expect, test } from "@playwright/test";
import { Buffer } from "node:buffer";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("editing equipment while a file loads does not replace the new edit", async ({ page }) => {
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
    await page.addInitScript(() => {
        const read = File.prototype.text;
        File.prototype.text = function () {
            return new Promise((resolve) => {
                window.releaseBuildRead = () => resolve(read.call(this));
            });
        };
    });
    await page.goto("/builder?ui=desktop");
    const helmet = page.getByLabel("Wybierz przedmiot dla slotu Hełm");
    await expect(helmet).toBeVisible();
    await page
        .locator('input[type="file"]')
        .first()
        .setInputFiles({
            name: "build.json",
            mimeType: "application/json",
            buffer: Buffer.from(
                JSON.stringify({
                    format: "broken-ranks-tool-build",
                    version: 1,
                    build: {
                        requestData: { slots: {}, characterStats: {} },
                        lockedSlots: [],
                        lockedDrifs: {},
                    },
                })
            ),
        });
    await page.waitForFunction(() => typeof window.releaseBuildRead === "function");
    await helmet.selectOption("1");
    await page.evaluate(() => window.releaseBuildRead());
    await expect(page.getByRole("alert")).toContainText(
        "Ekwipunek zmienił się podczas wczytywania buildu"
    );
    await expect(helmet).toHaveValue("1");
});
