/** Choose a task in the optimizer workflow. */
export const selectOptimizerMode = async (page, mode, t = (message) => message) => {
    const task = {
        ADVANCED: "Od zera",
        ADVISOR: "Doradca",
        REORGANIZE: "Reorganizacja",
    }[mode];
    const navigation = page.getByRole("navigation", { name: t("Tryb optymalizatora") });
    await navigation.getByRole("button", { name: t(task), exact: true }).click();
};
