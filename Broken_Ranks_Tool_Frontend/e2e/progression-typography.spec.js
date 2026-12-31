import { expect, test } from "@playwright/test";

const typography = async (locator) => {
    await expect(locator).toBeVisible();
    return locator.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
            family: style.fontFamily,
            size: style.fontSize,
            weight: style.fontWeight,
            spacing: style.letterSpacing,
            transform: style.textTransform,
        };
    });
};

for (const ui of ["desktop", "mobile"]) {
    test(`progression uses the local builds typography on ${ui}`, async ({ page }) => {
        await page.setViewportSize(
            ui === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 }
        );
        await page.goto(`/builds?ui=${ui}`);
        const title = await typography(page.locator(".build-library-heading h2"));
        const field = await typography(page.locator(".build-library-filters select"));
        const section = await typography(page.locator(".build-library-panel-heading h3").first());
        const label = await typography(page.locator(".build-library-filters label").first());

        await page.goto(`/progression-path?ui=${ui}`);
        expect(await typography(page.locator(".progression-heading h1"))).toEqual(title);
        expect(await typography(page.locator(".progression-source select").first())).toEqual(field);
        expect(await typography(page.locator(".progression-sources h2").first())).toEqual(section);
        expect(await typography(page.locator(".progression-source label").first())).toEqual(label);
    });
}
