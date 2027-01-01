import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
    EquipmentCalculationContext,
    EquipmentCatalogContext,
} from "../../../shared/state/EquipmentContext";
import { ModifierNamesContext } from "../../../shared/state/ModifierNamesContext";
import { useOptimizerLabels } from "../../optimizer/useOptimizerLabels";
import OptimizerLabelSettings from "../../optimizer/OptimizerLabelSettings";
import MobileStatsPanel from "./MobileStatsPanel";

const gameRules = {
    bonusTranslations: { CRITICAL_CHANCE: "Szansa na krytyk" },
    drifBonusCategories: { CRITICAL_CHANCE: "OFFENSIVE" },
};
const drifs = [{ id: 8, name: "Band", bonusType: "CRITICAL_CHANCE", size: "ARCYDRIF" }];
const calculation = {
    stats: { CRITICAL_CHANCE: "12%" },
    statSources: { drifCategories: { CRITICAL_CHANCE: "OFFENSIVE" } },
};
const catalog = { gameRules, data: { drifs } };

function Workspace() {
    const names = useOptimizerLabels(gameRules, drifs);
    return (
        <ModifierNamesContext.Provider value={names}>
            <EquipmentCalculationContext.Provider value={calculation}>
                <EquipmentCatalogContext.Provider value={catalog}>
                    <OptimizerLabelSettings />
                    <MobileStatsPanel />
                </EquipmentCatalogContext.Provider>
            </EquipmentCalculationContext.Provider>
        </ModifierNamesContext.Provider>
    );
}

it("switches mobile statistic labels with the global naming preference", () => {
    const { container } = render(<Workspace />);
    const stat = container.querySelector(".stat-name");
    const selector = screen.getByRole("combobox", { name: "Nazwy modów" });
    fireEvent.change(selector, { target: { value: "MODIFIERS" } });
    expect(stat).toHaveTextContent("Szansa na krytyk");
    fireEvent.change(selector, { target: { value: "DRIFS" } });
    expect(stat).toHaveTextContent("Band");
    fireEvent.change(selector, { target: { value: "MODIFIERS" } });
    expect(stat).toHaveTextContent("Szansa na krytyk");
});
