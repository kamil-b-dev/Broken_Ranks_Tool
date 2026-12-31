import { expect, test } from "@playwright/test";
import { builderCatalog } from "../src/test/fixtures/equipment/builderCatalog";

test("local build description keeps existing labels without exposing removed tools", async ({
    page,
}) => {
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
    const panel = page.locator(".saved-build-card").first().locator(".build-record-tools");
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
});
