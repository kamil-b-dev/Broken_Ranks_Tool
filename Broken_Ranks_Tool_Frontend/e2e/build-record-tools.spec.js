import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("local build cards stay compact and preserve description data", async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.route("**/api/initial-data", (route) => route.fulfill({ json: builderCatalog }));
    await page.goto("/builder?ui=desktop");
    await page.getByRole("button", { name: /Zapisz lokalnie/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "Zapisano lokalnie" })).toBeVisible();

    await page.evaluate(() => {
        const key = "broken-ranks-tool.build-library.v1";
        const library = JSON.parse(localStorage.getItem(key));
        library.builds[0].tags = ["pve"];
        localStorage.setItem(key, JSON.stringify(library));
    });
    await page.goto("/builds?ui=desktop");
    const card = page.locator(".saved-build-card").first();
    const cardActions = card.locator(".saved-build-actions").getByRole("button");
    await expect(cardActions).toHaveCount(4);
    const cardBoxes = await Promise.all(
        [0, 1, 2, 3].map((index) => cardActions.nth(index).boundingBox())
    );
    expect(cardBoxes.every((box) => box && Math.abs(box.y - cardBoxes[0].y) < 2)).toBe(true);
    const panel = card.locator(".build-record-tools");
    await panel.locator("summary").click();
    await expect(panel.locator("summary")).toHaveText("Opis");
    const actions = panel.locator(".build-record-actions").getByRole("button");
    await expect(actions).toHaveCount(3);
    const boxes = await Promise.all([0, 1, 2].map((index) => actions.nth(index).boundingBox()));
    expect(boxes.every((box) => box && Math.abs(box.y - boxes[0].y) < 2)).toBe(true);
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[1].x).toBeLessThan(boxes[2].x);
    await expect(panel.getByLabel("Oznaczenia (oddziel przecinkiem)")).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Sprawdź braki do tego buildu" })).toHaveCount(
        0
    );
    await expect(panel.getByRole("button", { name: "Pobierz PNG" })).toHaveCount(0);
    await panel.getByLabel("Notatka").fill("Plan");
    await panel.getByRole("button", { name: "Zapisz opis" }).click();
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    JSON.parse(localStorage.getItem("broken-ranks-tool.build-library.v1")).builds[0]
            )
        )
        .toMatchObject({ notes: "Plan", tags: ["pve"] });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/builds?ui=mobile");
    const mobileCard = page.locator(".saved-build-card").first();
    await expect(mobileCard).toBeVisible();
    expect(await mobileCard.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true
    );
    await expect(mobileCard.locator(".saved-build-actions").getByRole("button")).toHaveCount(4);
    const mobileActions = mobileCard.locator(".saved-build-actions").getByRole("button");
    const mobileBoxes = await Promise.all(
        [0, 1, 2, 3].map((index) => mobileActions.nth(index).boundingBox())
    );
    expect(mobileBoxes.every((box) => box && Math.abs(box.y - mobileBoxes[0].y) < 2)).toBe(true);
    expect(
        await mobileActions.evaluateAll((buttons) =>
            buttons.every((button) => button.scrollWidth <= button.clientWidth)
        )
    ).toBe(true);
    await mobileCard.locator(".is-danger").click();
    await expect(mobileCard.getByRole("button", { name: /Potwierd/ })).toBeVisible();
    await mobileCard.getByRole("button", { name: "Anuluj" }).click();
    await mobileCard.locator(".build-record-tools > summary").click();
    await expect(mobileCard.getByLabel("Notatka")).toHaveValue("Plan");
    await page.setViewportSize({ width: 320, height: 720 });
    await mobileCard.locator(".is-danger").click();
    const confirm = mobileCard.getByRole("button", { name: /Potwierd/ });
    await expect(confirm).toBeVisible();
    expect(await confirm.evaluate((button) => button.scrollWidth <= button.clientWidth)).toBe(true);
    await mobileCard.getByRole("button", { name: "Anuluj" }).click();
    expect(await mobileCard.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true
    );
});
