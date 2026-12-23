/** Choose a task in the new optimizer workflow, then the appropriate configuration depth. */
export const selectOptimizerMode = async (page, mode, t = (message) => message) => {
    const task = {
        SIMPLE: "Od zera",
        ADVANCED: "Od zera",
        ADVISOR: "Doradca",
        REORGANIZE: "Reorganizacja",
    }[mode];
    const navigation = page.getByRole("navigation", { name: t("Tryb optymalizatora") });
    await navigation.getByRole("button", { name: t(task), exact: true }).click();
    if (mode === "SIMPLE" || mode === "ADVANCED") {
        await page
            .getByRole("button", {
                name: t(mode === "SIMPLE" ? "Prosty" : "Zaawansowany"),
                exact: true,
            })
            .click();
    }
};
