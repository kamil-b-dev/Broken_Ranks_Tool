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
        expect(within(row).queryByText("Band")).not.toBeInTheDocument();
        expect(within(row).getByText("S ×2")).toBeInTheDocument();
        expect(within(row).getByText("A ×1")).toBeInTheDocument();
        expect(within(row).getByText("S ×1")).toBeInTheDocument();
        expect(within(row).getByText("A ×3")).toBeInTheDocument();
    });

    it("shows only stone names in drif mode and keeps distinct names separate", () => {
        render(
            <DrifComparisonTable
                nameMode="DRIFS"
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
                        locationsByBuild: [{ id: "a", locations: [{}] }],
                    },
                    {
                        id: "2",
                        name: "Band",
                        bonusType: "CRITICAL_CHANCE",
                        bonusLabel: "Szansa na krytyk",
                        category: "OFFENSIVE",
                        size: "ARCYDRIF",
                        locationsByBuild: [{ id: "b", locations: [{}, {}] }],
                    },
                    {
                        id: "3",
                        name: "Inny kamień",
                        bonusType: "CRITICAL_CHANCE",
                        bonusLabel: "Szansa na krytyk",
                        category: "OFFENSIVE",
                        size: "BIDRIF",
                        locationsByBuild: [{ id: "a", locations: [{}] }],
                    },
                ]}
                emptyLabel="Brak"
            />
        );
        const band = screen.getByText("Band").closest(".build-drif-modifier-row");
        const other = screen.getByText("Inny kamień").closest(".build-drif-modifier-row");
        expect(within(band).getByText("S ×1")).toBeInTheDocument();
        expect(within(band).getByText("A ×2")).toBeInTheDocument();
        expect(within(other).getByText("B ×1")).toBeInTheDocument();
        expect(screen.queryByText("Szansa na krytyk")).not.toBeInTheDocument();
        expect(screen.getAllByText("Drif")).toHaveLength(3);
    });

    it("keeps unknown categories and sizes visible without highlighting empty builds", () => {
        render(
            <DrifComparisonTable
                nameMode="DRIFS"
                outside
                builds={[
                    { id: "a", name: "Build 1" },
                    { id: "b", name: "Build 2" },
                    { id: "c", name: "Build 3" },
                ]}
                entries={[
                    {
                        id: "unknown",
                        bonusLabel: "Nieznany bonus",
                        category: "UNRECOGNIZED",
                        size: "UNKNOWN_SIZE",
                        locationsByBuild: [{ id: "b", locations: [{}] }],
                    },
                ]}
                emptyLabel="Brak"
            />
        );
        const row = screen.getByText("Nieznany bonus").closest(".build-drif-modifier-row");
        expect(within(row).getByText("? ×1")).toBeInTheDocument();
        expect(within(row).getAllByText("×0")).toHaveLength(2);
        expect(row.querySelectorAll(".is-different")).toHaveLength(1);
    });
});
