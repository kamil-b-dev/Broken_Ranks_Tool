import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ModifierNamesContext } from "../../shared/state/ModifierNamesContext";
import { useOptimizerLabels } from "../optimizer/useOptimizerLabels";
import { createOptimizerLabels, OPTIMIZER_LABEL_STORAGE_KEY } from "../optimizer/optimizerLabels";
import OptimizerLabelSettings from "../optimizer/OptimizerLabelSettings";
import { OptimizerLabelContext } from "../optimizer/optimizerLabelContext";
import AdvisorExclusions from "../optimizer/advisor/AdvisorExclusions";
import EquipmentSlotOverview from "./equipment/EquipmentSlotOverview";
import StatsPanel from "./stats-panel/StatsPanel";

const rules = {
    bonusTranslations: { CRITICAL_CHANCE: "Szansa na krytyk" },
    drifBasePowers: { CRITICAL_CHANCE: 1 },
    drifBonusCategories: { CRITICAL_CHANCE: "OFFENSIVE" },
};
const drifs = [
    { id: 8, name: "Band", bonusType: "CRITICAL_CHANCE", category: "OFFENSIVE", size: "ARCYDRIF" },
];

function Workspace() {
    const names = useOptimizerLabels(rules, drifs);
    return (
        <ModifierNamesContext.Provider value={names}>
            <OptimizerLabelContext.Provider value={names}>
                <OptimizerLabelSettings />
                <EquipmentSlotOverview
                    slotKey="helmet"
                    label="Hełm"
                    item={{ id: 1, name: "Hełm" }}
                    slotData={{ drifIds: [8], drifLevels: [21] }}
                    drifs={drifs}
                    bonusTranslations={rules.bonusTranslations}
                />
                <StatsPanel
                    stats={{ CRITICAL_CHANCE: "12%" }}
                    statSources={{ drifCategories: { CRITICAL_CHANCE: "OFFENSIVE" } }}
                    gameRules={rules}
                    onCalculate={() => {}}
                />
                <AdvisorExclusions
                    settings={{}}
                    onChange={() => {}}
                    data={{ items: [] }}
                    gameRules={rules}
                />
            </OptimizerLabelContext.Provider>
        </ModifierNamesContext.Provider>
    );
}

it("switches names in equipment, statistics and advisor without changing the selection", () => {
    localStorage.removeItem(OPTIMIZER_LABEL_STORAGE_KEY);
    const { container } = render(<Workspace />);
    const slot = container.querySelector(".equipment-slot-drif");
    const stat = container.querySelector(".stat-name");
    const exclusions = screen.getByLabelText("Nie kupuj typu drifa");
    expect(slot).toHaveTextContent("Szansa na krytyk");
    expect(stat).toHaveTextContent("Szansa na krytyk");
    expect(within(exclusions).getByRole("option", { name: "Szansa na krytyk" })).toHaveValue(
        "CRITICAL_CHANCE"
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Nazwy modów" }), {
        target: { value: "DRIFS" },
    });
    expect(slot).toHaveTextContent("Band");
    expect(slot).not.toHaveTextContent("Szansa na krytyk");
    expect(stat).toHaveTextContent("Band");
    expect(within(exclusions).getByRole("option", { name: "Band" })).toHaveValue("CRITICAL_CHANCE");

    fireEvent.change(screen.getByRole("combobox", { name: "Nazwy modów" }), {
        target: { value: "MODIFIERS" },
    });
    expect(slot).toHaveTextContent("Szansa na krytyk");
    expect(stat).toHaveTextContent("Szansa na krytyk");
    localStorage.removeItem(OPTIMIZER_LABEL_STORAGE_KEY);
});

it("formats known drif labels without rewriting unrelated names", () => {
    const names = createOptimizerLabels(rules, drifs, "MODIFIERS");
    expect(names.getDrifName({ name: "Band" })).toBe("Szansa na krytyk");
    expect(names.getName("CRITICAL_CHANCE", "Band")).toBe("Szansa na krytyk");
    expect(names.formatText("Band")).toBe("Szansa na krytyk");
    expect(names.formatText("Przenieś SUBDRIF Band 6")).toBe("Przenieś SUBDRIF Szansa na krytyk 6");
    expect(names.formatDrifLabel("ARCYDRIF Band")).toBe("ARCYDRIF Szansa na krytyk");
    expect(names.formatDrifLabel("Przedmiot: Band")).toBe("Przedmiot: Band");
    expect(names.getDrifName({ name: "Nieznany" })).toBe("Nieznany");
});
