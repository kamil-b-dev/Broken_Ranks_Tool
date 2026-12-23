import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OptimizerVariantsSection from "./OptimizerVariantsSection";
import { OptimizerLabelContext } from "./optimizerLabelContext";
import { createOptimizerLabels } from "./optimizerLabels";

const variants = [
    { main: true, bonusName: "main", setup: { id: "main" } },
    {
        bonusName: "Szansa na krytyk",
        setup: { id: "alternative" },
        finalValue: 10,
        variantValue: 12.5,
        gain: 2.5,
        totalLoss: 1,
        changeCount: 1,
        score: 1.5,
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
            { statKey: "criticalChance", finalValue: "10%", variantValue: "12,5%" },
            { statKey: "cooldown", finalValue: "-5%", variantValue: "-8%" },
        ],
    },
];

describe("OptimizerVariantsSection", () => {
    it("changes display names while selecting and applying the original variant object", async () => {
        const user = userEvent.setup();
        const original = structuredClone(variants);
        const onSelect = vi.fn();
        const onApply = vi.fn();
        const rules = { bonusTranslations: { criticalChance: "Szansa na krytyk" } };
        const drifs = [{ name: "Band", bonusType: "criticalChance" }];
        const view = (mode) => (
            <OptimizerLabelContext.Provider value={createOptimizerLabels(rules, drifs, mode)}>
                <OptimizerVariantsSection
                    variants={variants}
                    activeIndex={1}
                    onSelect={onSelect}
                    onApply={onApply}
                />
            </OptimizerLabelContext.Provider>
        );
        const rendered = render(view("DRIFS"));
        await user.click(screen.getByRole("button", { name: /Band/ }));
        await user.click(screen.getByRole("button", { name: "Zastosuj wybrany wariant" }));
        expect(onSelect).toHaveBeenCalledWith(variants[1], 1);
        expect(onApply).toHaveBeenCalledWith(variants[1], 1);
        expect(onApply.mock.calls[0][0]).toBe(variants[1]);
        rendered.rerender(view("MODIFIERS"));
        expect(screen.getByRole("button", { name: /Szansa na krytyk/ })).toBeInTheDocument();
        expect(variants).toEqual(original);
    });
    it("presents the comparison between selection and explicit application and does not apply on selection", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        const onApply = vi.fn();
        render(
            <OptimizerVariantsSection
                variants={variants}
                activeIndex={1}
                onSelect={onSelect}
                onApply={onApply}
                preview={<p>Comparison preview</p>}
                applyDisabled
            />
        );
        const selected = screen.getByRole("button", { name: /Szansa na krytyk/ });
        const apply = screen.getByRole("button", { name: "Zastosuj wybrany wariant" });
        expect(selected).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText("Comparison preview").compareDocumentPosition(apply)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING
        );
        await user.click(selected);
        expect(onSelect).toHaveBeenCalledWith(variants[1], 1);
        expect(onApply).not.toHaveBeenCalled();
        expect(apply).toBeDisabled();
    });

    it("keeps the advisor plan and goal review before the manual apply action", async () => {
        const user = userEvent.setup();
        const onApply = vi.fn();
        const onSelect = vi.fn();
        render(
            <OptimizerVariantsSection
                variants={variants}
                activeIndex={1}
                advisory
                onSelect={onSelect}
                onApply={onApply}
                preview={<p>Advisor plan</p>}
                review={<p>Goal review</p>}
            />
        );
        const plan = screen.getByText("Advisor plan");
        const review = screen.getByText("Goal review");
        const apply = screen.getByRole("button", { name: "Zastosuj wybrany wariant" });
        expect(plan.compareDocumentPosition(review)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(review.compareDocumentPosition(apply)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        await user.click(screen.getByRole("button", { name: /Szansa na krytyk/ }));
        expect(onApply).not.toHaveBeenCalled();
        await user.click(apply);
        expect(onApply).toHaveBeenCalledWith(variants[1], 1);
    });

    it.each([
        [1, "1 działanie"],
        [3, "3 działania"],
        [5, "5 działań"],
        [12, "12 działań"],
    ])("labels advisor action count %i naturally", (changeCount, label) => {
        render(
            <OptimizerVariantsSection
                advisory
                variants={[{ ...variants[1], changeCount }]}
                activeIndex={0}
                onSelect={vi.fn()}
            />
        );
        expect(screen.getByText(label)).toBeInTheDocument();
    });

    it("still shows the goal review when the advisor has no proposal", () => {
        render(<OptimizerVariantsSection advisory variants={[]} review={<p>Goal review</p>} />);
        expect(screen.getByText("Goal review")).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Zastosuj wybrany wariant" })
        ).not.toBeInTheDocument();
    });

    it("does not add placeholder copy when variants are unavailable", () => {
        const { container } = render(<OptimizerVariantsSection />);

        expect(container.querySelector(".optimizer-variant-list")).not.toBeInTheDocument();
    });

    it("presents variant changes and delegates selection", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        render(
            <OptimizerVariantsSection
                variants={variants}
                activeIndex={0}
                maxCaps={{ criticalChance: 42, cooldown: -30 }}
                translations={{ criticalChance: "Szansa na krytyk", cooldown: "Redukcja tur" }}
                onSelect={onSelect}
            />
        );

        expect(screen.getByText("Wybrany")).toBeInTheDocument();
        expect(
            screen.getByText(
                (_content, element) =>
                    element.tagName === "STRONG" && element.textContent === "10% → 12,5%"
            )
        ).toBeInTheDocument();
        const alternative = screen.getByRole("button", { name: /Szansa na krytyk/ });
        await user.click(alternative);

        expect(onSelect).toHaveBeenCalledWith(variants[1], 1);
    });
});
