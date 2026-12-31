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
    test(`builder uses local library typography on ${ui}`, async ({ page }) => {
        await page.setViewportSize(
            ui === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 }
        );
        await page.goto(`/builds?ui=${ui}`);
        const title = await typography(page.locator(".build-library-heading h2"));
        if (ui === "mobile") {
            await page.goto("/builder?ui=mobile");
            expect(await typography(page.locator(".mobile-builder .mobile-page-title h1"))).toEqual(
                title
            );
            return;
        }

        const section = await typography(page.locator(".build-library-panel-heading h3").first());
        const field = await typography(page.locator(".build-library-filters select"));
        await page.goto("/builder?ui=desktop");
        expect(
            await typography(page.locator(".builder-theme .workbench-heading h2").first())
        ).toEqual(title);
        expect(await typography(page.locator(".selected-slot-editor-heading h3"))).toEqual(section);
        expect(await typography(page.locator(".item-database-theme input[type='text']"))).toEqual(
            field
        );
    });
}
