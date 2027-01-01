import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import BuildComparison from "./BuildComparison";
import OptimizerLabelSettings from "../optimizer/OptimizerLabelSettings";
import { OPTIMIZER_LABEL_STORAGE_KEY } from "../optimizer/optimizerLabels";

const builds = [
    {
        id: "a",
        name: "PvE",
        payload: {
            build: {
                characterConfig: { level: 140 },
                requestData: {
                    slots: {
                        helmet: {
                            itemId: 1,
                            itemStars: 5,
                            drifIds: [8],
                            drifLevels: { 0: 21 },
                        },
                    },
                },
            },
        },
        stats: {
            ATTACK: 100,
            HP: 500,
            ORB_ATTACK: 3,
            CRITICAL_CHANCE: 8,
            DAMAGE_REDUCTION: 5,
            MANA_REGEN: 3,
        },
        statSources: {
            drifCategories: {
                CRITICAL_CHANCE: "OFFENSIVE",
                DAMAGE_REDUCTION: "DEFENSIVE",
                MANA_REGEN: "UTILITY",
            },
            orbBonusTypes: ["ORB_ATTACK"],
        },
    },
    {
        id: "b",
        name: "PvP",
        payload: {
            build: {
                characterConfig: { level: 120 },
                requestData: {
                    slots: {
                        helmet: {
                            itemId: 2,
                            itemStars: 6,
                            drifIds: [8, 11, 12],
                            drifLevels: { 0: 21, 1: 16, 2: 11 },
                        },
                    },
                },
            },
        },
        stats: {
            ATTACK: 125,
            HP: 500,
            ORB_ATTACK: 3,
            CRITICAL_CHANCE: 10,
            DAMAGE_REDUCTION: 5,
            MANA_REGEN: 4,
        },
        statSources: {
            drifCategories: {
                CRITICAL_CHANCE: "OFFENSIVE",
                DAMAGE_REDUCTION: "DEFENSIVE",
                MANA_REGEN: "UTILITY",
            },
            orbBonusTypes: ["ORB_ATTACK"],
        },
    },
];

describe("BuildComparison", () => {
    it("shows matching and differing equipment and statistics without a filter", async () => {
        const user = userEvent.setup();
        localStorage.removeItem(OPTIMIZER_LABEL_STORAGE_KEY);
        render(
            <>
                <OptimizerLabelSettings />
                <BuildComparison
                    builds={builds}
                    items={[
                        { id: 1, name: "Hełm ognia", tier: "X" },
                        { id: 2, name: "Hełm mroku", tier: "XI" },
                    ]}
                    drifs={[
                        {
                            id: 8,
                            name: "Ling",
                            bonusType: "CRITICAL_CHANCE",
                            category: "OFFENSIVE",
                            size: "SUBDRIF",
                        },
                        {
                            id: 11,
                            name: "Teld",
                            bonusType: "DAMAGE_REDUCTION",
                            category: "DEFENSIVE",
                            size: "BIDRIF",
                        },
                        {
                            id: 12,
                            name: "Alom",
                            bonusType: "MANA_REGEN",
                            category: "UTILITY",
                            size: "MAGNIDRIF",
                        },
                    ]}
                    gameRules={{
                        bonusTranslations: {
                            ATTACK: "Atak",
                            ORB_ATTACK: "Atak z orba",
                            CRITICAL_CHANCE: "Szansa na krytyk",
                            DAMAGE_REDUCTION: "Redukcja obrażeń",
                            MANA_REGEN: "Regeneracja many",
                        },
                    }}
                />
            </>
        );

        expect(screen.getByText("Hełm ognia")).toBeInTheDocument();
        expect(screen.getByText("Hełm mroku")).toBeInTheDocument();
        expect(
            screen
                .getByRole("tabpanel", { name: "Ekwipunek" })
                .querySelectorAll(".build-comparison-row:not(.build-comparison-header)")
        ).toHaveLength(12);
        await user.click(screen.getByRole("tab", { name: "Postać i orby" }));
        expect(screen.getByText("Atak")).toBeInTheDocument();
        expect(screen.getByText("125")).toBeInTheDocument();
        expect(
            screen.queryByRole("checkbox", { name: "W tabelach: tylko różnice" })
        ).not.toBeInTheDocument();
        expect(screen.getByText("HP")).toBeInTheDocument();
        expect(screen.getByText("Atak z orba")).toBeInTheDocument();
        const attackRow = screen.getByText("Atak").closest(".build-comparison-row");
        expect(attackRow.querySelector(".is-stat-worst")).toHaveTextContent("100");
        expect(attackRow.querySelector(".is-stat-best")).toHaveTextContent("125");

        await user.click(screen.getByRole("tab", { name: "Drify" }));
        expect(screen.getByText("Część wspólna")).toBeInTheDocument();
        expect(screen.getAllByText("Ofensywne").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Defensywne").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Użytkowe").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Szansa na krytyk").length).toBeGreaterThan(0);
        const common = within(screen.getByText("Część wspólna").closest("section"));
        const sharedRow = common
            .getByText("Szansa na krytyk", { selector: ".build-drif-modifier-label > span" })
            .closest(".build-drif-modifier-row");
        expect(within(sharedRow).queryByText("Ling")).not.toBeInTheDocument();
        expect(within(sharedRow).getAllByText("S ×1")).toHaveLength(2);
        expect(common.queryByText(/Hełm/)).not.toBeInTheDocument();
        const unique = within(screen.getByText("Poza wspólną częścią").closest("section"));
        expect(unique.getByText("Redukcja obrażeń")).toBeInTheDocument();
        expect(unique.getByText("Regeneracja many")).toBeInTheDocument();
        expect(unique.queryByText("Teld")).not.toBeInTheDocument();
        expect(unique.queryByText("Alom")).not.toBeInTheDocument();
        expect(unique.getByText("B ×1")).toBeInTheDocument();
        expect(unique.getByText("M ×1")).toBeInTheDocument();
        expect(unique.getAllByText("×0")).toHaveLength(2);
        expect(unique.queryByText(/Hełm/)).not.toBeInTheDocument();
        expect(
            screen.getByText("Redukcja obrażeń", { selector: ".build-comparison-label" })
        ).toBeInTheDocument();
        const statRow = screen
            .getByText("Szansa na krytyk", { selector: ".build-comparison-label" })
            .closest(".build-comparison-row");
        expect(within(statRow).queryByText(/Ling/)).not.toBeInTheDocument();
        expect(within(statRow).getAllByText(/poz\. 21/)).toHaveLength(2);
        expect(within(statRow).queryByText(/Hełm/)).not.toBeInTheDocument();

        const nameSetting = screen.getByRole("combobox", { name: "Nazwy modów" });
        await user.selectOptions(nameSetting, "DRIFS");
        expect(common.getByText("Ling")).toBeInTheDocument();
        const namedStatRow = screen
            .getByText("Ling", { selector: ".build-comparison-label" })
            .closest(".build-comparison-row");
        expect(within(namedStatRow).queryByText("Szansa na krytyk")).not.toBeInTheDocument();
        expect(common.queryByText("Szansa na krytyk")).not.toBeInTheDocument();
        expect(unique.getByText("Teld")).toBeInTheDocument();
        expect(unique.getByText("Alom")).toBeInTheDocument();
        expect(unique.queryByText("Redukcja obrażeń")).not.toBeInTheDocument();
        await user.selectOptions(nameSetting, "MODIFIERS");
        expect(
            common.getByText("Szansa na krytyk", { selector: ".build-drif-modifier-label > span" })
        ).toBeInTheDocument();
        localStorage.removeItem(OPTIMIZER_LABEL_STORAGE_KEY);
    });
});
