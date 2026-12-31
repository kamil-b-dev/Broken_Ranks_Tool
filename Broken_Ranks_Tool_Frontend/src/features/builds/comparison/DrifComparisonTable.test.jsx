import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DrifComparisonTable from "./DrifComparisonTable";

describe("DrifComparisonTable", () => {
    it("keeps modifier names and sums each size separately for every build", () => {
        render(
            <DrifComparisonTable
                builds={[
                    { id: "a", name: "Build 1" },
                    { id: "b", name: "Build 2" },
                ]}
                entries={[
                    {
                        id: "1",
                        name: "Band",
                        bonusType: "CRITICAL_CHANCE",
                        bonusLabel: "Szansa na krytyk",
                        category: "OFFENSIVE",
                        size: "SUBDRIF",
                        locationsByBuild: [
                            { id: "a", locations: [{}, {}] },
                            { id: "b", locations: [{}] },
                        ],
                    },
                    {
                        id: "2",
                        name: "Band",
                        bonusType: "CRITICAL_CHANCE",
                        bonusLabel: "Szansa na krytyk",
                        category: "OFFENSIVE",
                        size: "ARCYDRIF",
                        locationsByBuild: [
                            { id: "a", locations: [{}] },
                            { id: "b", locations: [{}, {}, {}] },
                        ],
                    },
                ]}
                emptyLabel="Brak"
            />
        );
        const row = screen.getByText("Szansa na krytyk").closest(".build-drif-modifier-row");
        expect(within(row).getByText("Band")).toBeInTheDocument();
        expect(within(row).getByText("S ×2")).toBeInTheDocument();
        expect(within(row).getByText("A ×1")).toBeInTheDocument();
        expect(within(row).getByText("S ×1")).toBeInTheDocument();
        expect(within(row).getByText("A ×3")).toBeInTheDocument();
    });
});
