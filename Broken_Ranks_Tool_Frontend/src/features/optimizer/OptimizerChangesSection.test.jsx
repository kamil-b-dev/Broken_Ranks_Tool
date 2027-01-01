import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import OptimizerChangesSection from "./OptimizerChangesSection";

describe("OptimizerChangesSection", () => {
    it("summarizes placement and calculator changes for the selected variant", () => {
        render(
            <OptimizerChangesSection
                variant={{
                    changes: [
                        {
                            slotKey: "helmet",
                            itemName: "Hełm testowy",
                            fromModifier: null,
                            toModifier: "Krytyk",
                            toLevel: 4,
                        },
                    ],
                    statChanges: [
                        {
                            statKey: "criticalChance",
                            finalValue: "10%",
                            variantValue: "12,5%",
                        },
                    ],
                }}
                maxCaps={{ criticalChance: 42 }}
                translations={{ criticalChance: "Szansa na krytyk" }}
            />
        );

        expect(screen.getByText("Hełm testowy")).toBeInTheDocument();
        expect(screen.getByText("Puste miejsce")).toBeInTheDocument();
        expect(screen.getByText("Krytyk 4")).toBeInTheDocument();
        expect(screen.getByText(/Szansa na krytyk/).parentElement).toHaveTextContent("10% → 12,5%");
    });

    it("prefers advisor actions and hides unchanged calculator values", () => {
        render(
            <OptimizerChangesSection
                advisory
                variant={{
                    advisorActions: ["Kup nowy drif", "Przenieś drif do hełmu"],
                    changes: [{ slotKey: "helmet", itemName: "Hełm" }],
                    statChanges: [
                        { statKey: "same", finalValue: "10%", variantValue: "10%" },
                        { statKey: "mana", finalValue: "-10%", variantValue: "-15%" },
                    ],
                }}
                maxCaps={{ mana: -60 }}
                translations={{ same: "Bez zmiany", mana: "Zużycie many" }}
            />
        );

        const plan = screen.getByRole("list", { name: "Plan zmian" });
        expect(plan).toHaveTextContent("Kup nowy drif");
        expect(plan.compareDocumentPosition(screen.getByLabelText("Zmiany statystyk"))).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING
        );
        expect(screen.queryByText("Hełm")).not.toBeInTheDocument();
        expect(screen.queryByText(/Bez zmiany/)).not.toBeInTheDocument();
        expect(screen.getByText(/Zużycie many/).parentElement).toHaveClass("is-positive");
    });

    it("shows reported statistics even without placement changes and reveals the full comparison on request", () => {
        render(
            <OptimizerChangesSection
                variant={{
                    changes: [],
                    statChanges: Array.from({ length: 5 }, (_, i) => ({
                        statKey: `stat-${i}`,
                        finalValue: "10%",
                        variantValue: "12%",
                    })),
                }}
            />
        );
        expect(screen.getByText("Wartość bazowa → wybrany wariant")).toBeVisible();
        expect(screen.queryByText(/stat-4/)).not.toBeInTheDocument();
        const more = screen.getByRole("button", { name: "Pokaż wszystkie zmiany" });
        expect(more).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(more);
        expect(screen.getByText(/stat-4/).parentElement).toHaveTextContent("10% → 12%");
        fireEvent.click(screen.getByRole("button", { name: "Pokaż skrót zmian" }));
        expect(screen.queryByText(/stat-4/)).not.toBeInTheDocument();
    });

    it("does not add placeholder copy when no alternative is selected", () => {
        const { container } = render(<OptimizerChangesSection variant={null} />);

        expect(container.querySelector(".optimizer-change-list")).not.toBeInTheDocument();
    });
});
