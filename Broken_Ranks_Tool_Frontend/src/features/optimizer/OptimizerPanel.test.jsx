import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OptimizerPanel from "./OptimizerPanel";
import { useEquipment } from "../../shared/state/EquipmentContext";
import { advisorBuildSignature } from "./advisor/advisorBuildSignature";
import { writeOptimizerDraft } from "../../app/storage/workingDraftStorage";
import { createOptimizerConfigPayload } from "./optimizerConfiguration";
vi.mock("../../api/equipmentApi", () => ({
    calculateEquipmentStats: vi
        .fn()
        .mockResolvedValue({ stats: { CRITICAL_CHANCE: "18.25%", ARMOR: "5%" } }),
}));

vi.mock("../../shared/state/EquipmentContext", () => ({
    useEquipment: vi.fn(),
    useEquipmentLocksState: () => useEquipment(),
}));

const optimizationResult = {
    success: true,
    applied: false,
    message: "Znaleziono konfigurację.",
    drifsPlaced: 0,
    executionTimeSeconds: 0,
    warnings: [],
    goalResults: [],
    itemsByDrifBonus: {},
    nextVariants: [],
};

const equipment = {
    gameRules: {
        bonusTranslations: {
            CRITICAL_CHANCE: "Szansa na krytyk",
            ARMOR: "Pancerz",
        },
        drifBonusCategories: {
            CRITICAL_CHANCE: "OFFENSIVE",
            ARMOR: "DEFENSIVE",
        },
        drifBasePowers: {
            CRITICAL_CHANCE: 5,
            ARMOR: 10,
        },
        drifMaxCaps: {
            CRITICAL_CHANCE: 50,
            ARMOR: null,
        },
        drifPenaltyMultipliers: {},
    },
    drifCategories: {
        OFFENSIVE: "Ofensywne",
        DEFENSIVE: "Defensywne",
        UTILITY: "Użytkowe",
    },
    runDrifOptimization: vi.fn().mockResolvedValue(optimizationResult),
    requestData: { slots: {} },
    data: { items: [], drifs: [] },
    lockedSlots: [],
    lockedDrifs: {},
    toggleSlotLock: vi.fn(),
    toggleDrifLock: vi.fn(),
    applyOptimizationSetup: vi.fn(),
};

const settings = {
    mode: "BUILD_FROM_SCRATCH",
    configurationMode: "ADVANCED",
    forceMaximizationByDrifBonus: true,
    generateVariants: true,
    maxVariantLossPercent: 125,
};

const renderPanel = (onOptimizerSettingsChange = vi.fn()) =>
    render(
        <OptimizerPanel
            optimizerSettings={settings}
            onOptimizerSettingsChange={onOptimizerSettingsChange}
        />
    );

describe("OptimizerPanel", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
        equipment.runDrifOptimization.mockResolvedValue(optimizationResult);
        useEquipment.mockReturnValue(equipment);
    });

    it("keeps optional locks accessible and displays the saved lock count when collapsed", async () => {
        useEquipment.mockReturnValue({
            ...equipment,
            lockedSlots: ["helmet"],
            lockedDrifs: { weapon: [0] },
        });
        const user = userEvent.setup();
        renderPanel();
        const disclosure = screen.getByRole("button", { name: "Blokady opcjonalne (2)" });
        expect(disclosure).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("region", { name: "Blokady buildu" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Pomoc: Blokady" })).toBeVisible();
        await user.click(disclosure);
        expect(disclosure).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByRole("region", { name: "Blokady buildu" })).toBeVisible();
        await user.click(disclosure);
        expect(disclosure).toHaveAttribute("aria-expanded", "false");
        await user.click(disclosure);
        expect(disclosure).toHaveAttribute("aria-expanded", "true");
        expect(equipment.toggleSlotLock).not.toHaveBeenCalled();
        expect(equipment.toggleDrifLock).not.toHaveBeenCalled();
    });

    it("focuses configuration and results without discarding goals", async () => {
        const user = userEvent.setup();
        const onSettingsChange = vi.fn();
        renderPanel(onSettingsChange);
        await user.click(await screen.findByText("Szansa na krytyk"));
        const navigation = screen.getByRole("navigation", { name: "Sekcje optymalizatora" });
        await user.click(within(navigation).getByRole("button", { name: "Blokady" }));
        const disclosure = screen.getByRole("button", { name: "Blokady opcjonalne (0)" });
        expect(disclosure).toHaveAttribute("aria-expanded", "true");
        await user.click(disclosure);
        expect(disclosure).toHaveAttribute("aria-expanded", "false");
        await user.click(within(navigation).getByRole("button", { name: "Bonusy" }));
        expect(
            screen.getByRole("heading", { name: "Zdefiniuj build, który chcesz uzyskać" })
        ).toHaveFocus();
        await user.click(within(navigation).getByRole("button", { name: "Raport" }));
        expect(screen.getByRole("heading", { name: "Wynik", exact: true })).toHaveFocus();
        expect(
            screen.queryByRole("button", { name: /Wróć do ustawień zadania/ })
        ).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Przejdź do wyniku/ })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Uruchom optymalizację/i })).toBeEnabled();
        await user.click(disclosure);
        await user.click(screen.getByRole("button", { name: "Doradca", exact: true }));
        expect(disclosure).toHaveAttribute("aria-expanded", "true");
        expect(onSettingsChange).toHaveBeenCalled();
    });

    it("restores priorities and optimizer settings from the browser draft", async () => {
        writeOptimizerDraft(
            createOptimizerConfigPayload(
                [
                    {
                        key: "CRITICAL_CHANCE",
                        weight: 22,
                        min: 2,
                        max: 6,
                        forceCap: false,
                        forcePercentage: false,
                        forcedPercentage: "",
                        maximize: true,
                    },
                ],
                {
                    mode: "BUILD_FROM_SCRATCH",
                    forceMaximizationByDrifBonus: false,
                    generateVariants: false,
                    maxVariantLossPercent: 8,
                }
            )
        );
        const onSettingsChange = vi.fn();

        renderPanel(onSettingsChange);

        await waitFor(() =>
            expect(screen.getByRole("button", { name: /Uruchom optymalizację/i })).toBeEnabled()
        );
        expect(screen.getByText("Szansa na krytyk")).toBeInTheDocument();
        const restoreSettings = onSettingsChange.mock.calls[0][0];
        expect(restoreSettings(settings)).toMatchObject({
            forceMaximizationByDrifBonus: false,
            generateVariants: false,
            maxVariantLossPercent: 8,
        });
    });

    it("builds a normalized optimization request from the selected priority", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.click(await screen.findByText("Szansa na krytyk"));

        fireEvent.change(screen.getByRole("spinbutton", { name: /Minimalna liczba drifów/i }), {
            target: { value: "-4" },
        });
        fireEvent.change(screen.getByRole("spinbutton", { name: /Maksymalna liczba drifów/i }), {
            target: { value: "99" },
        });
        await user.click(screen.getByRole("button", { name: /Wymuś konkretny procent/i }));
        await user.type(screen.getByRole("spinbutton", { name: /Wymuszony procent/i }), "42.5");
        await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));

        await waitFor(() => expect(equipment.runDrifOptimization).toHaveBeenCalledOnce());
        expect(equipment.runDrifOptimization).toHaveBeenCalledWith({
            mode: "BUILD_FROM_SCRATCH",
            configurationMode: "ADVANCED",
            priorities: { CRITICAL_CHANCE: 15 },
            targetQuantities: { CRITICAL_CHANCE: { min: 0, max: 12 } },
            forceCapBonuses: [],
            forcedPercentageTargets: { CRITICAL_CHANCE: 42.5 },
            maximizeBonuses: [],
            drifSizeQuantities: {},
            forceMaximizationByDrifBonus: true,
            generateVariants: true,
            maxVariantLossPercent: 100,
        });
    });

    it("rejects an invalid percentage and clears the notice after correction", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.click(await screen.findByText("Szansa na krytyk"));
        await user.click(screen.getByRole("button", { name: /Wymuś konkretny procent/i }));
        await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Podaj poprawny, nieujemny procent dla: Szansa na krytyk."
        );
        expect(equipment.runDrifOptimization).not.toHaveBeenCalled();

        await user.type(screen.getByRole("spinbutton", { name: /Wymuszony procent/i }), "42");
        await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));

        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        await waitFor(() => expect(equipment.runDrifOptimization).toHaveBeenCalledOnce());
    });

    it("filters, selects, removes, and restores available bonuses", async () => {
        const user = userEvent.setup();
        renderPanel();

        const search = screen.getByPlaceholderText("Szukaj statystyki...");
        await user.type(search, "pancerz");
        expect(screen.getByText("Pancerz")).toBeInTheDocument();
        expect(screen.queryByText("Szansa na krytyk")).not.toBeInTheDocument();

        await user.click(screen.getByText("Pancerz"));
        expect(screen.getByRole("button", { name: /Uruchom optymalizację/i })).toBeEnabled();
        await user.click(screen.getByTitle("Usuń z priorytetów"));

        expect(screen.getByRole("button", { name: /Uruchom optymalizację/i })).toBeDisabled();
        expect(screen.getByText("Pancerz")).toBeInTheDocument();
    });

    it("imports known priorities and clamps unsafe configuration values", async () => {
        const user = userEvent.setup();
        const onSettingsChange = vi.fn();
        const { container } = renderPanel(onSettingsChange);
        const configuration = new File(
            [
                JSON.stringify({
                    format: "broken-ranks-tool-optimizer-config",
                    version: 1,
                    settings: { maxVariantLossPercent: -20 },
                    priorities: [
                        {
                            key: "CRITICAL_CHANCE",
                            weight: 99,
                            min: -3,
                            max: 40,
                            forceCap: true,
                            forcePercentage: true,
                            forcedPercentage: 25,
                            maximize: true,
                        },
                        { key: "UNKNOWN_BONUS", weight: 10 },
                    ],
                }),
            ],
            "optimizer.json",
            { type: "application/json" }
        );

        await user.upload(
            container.querySelector('.optimizer-priority-toolbar input[type="file"]'),
            configuration
        );

        expect(await screen.findByText("Szansa na krytyk")).toBeInTheDocument();
        await user.click(
            await screen.findByRole("button", { name: "Szansa na krytyk", expanded: true })
        );
        expect(screen.getByText(/waga 30 · 0–12 · cel: cap/i)).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(
            "Wczytano konfigurację: 1 priorytetów."
        );
        const updateSettings = onSettingsChange.mock.calls[0][0];
        expect(updateSettings(settings)).toEqual({
            ...settings,
            advisorExclusions: { itemIds: [], purchaseBonusTypes: [] },
            backpackOnly: false,
            advisorProfession: "AUTO",
            advisorPurchaseScope: "GOAL_ONLY",
            configurationMode: "ADVANCED",
            legacySimple: null,
            maxVariantLossPercent: 0,
            simpleProfile: "BARBARIAN",
            simpleOptions: expect.objectContaining({
                damageDrifs: 7,
                accuracyDrifs: 6,
                element: "FIRE",
            }),
            simpleAspects: {},
        });
    });

    it("applies a selected optimization variant to the calculator", async () => {
        const user = userEvent.setup();
        const setup = { slots: { helmet: { itemId: 7 } } };
        const calculationResult = {
            stats: { CRITICAL_CHANCE: "45%" },
            drifCategories: { CRITICAL_CHANCE: "OFFENSIVE" },
            orbBonusTypes: [],
        };
        equipment.applyOptimizationSetup.mockReturnValue(true);
        equipment.runDrifOptimization.mockResolvedValue({
            ...optimizationResult,
            nextVariants: [
                {
                    main: false,
                    bonusName: "Alternatywa krytyczna",
                    finalValue: 40,
                    variantValue: 45,
                    gain: 5,
                    totalLoss: 1,
                    changeCount: 1,
                    score: 9,
                    changes: [],
                    statChanges: [],
                    setup,
                    calculationResult,
                },
            ],
        });
        renderPanel();

        await user.click(await screen.findByText("Szansa na krytyk"));
        await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));
        await user.click(await screen.findByRole("button", { name: /Alternatywa krytyczna/i }));
        await user.click(screen.getByRole("button", { name: /Zastosuj wybrany wariant/i }));

        expect(equipment.applyOptimizationSetup).toHaveBeenCalledWith(setup, calculationResult);
    });

    it("reports whether the displayed variant is actually equipped and counts its stones", async () => {
        const user = userEvent.setup();
        const original = { slots: { helmet: { itemId: 7, drifIds: [60] } }, characterStats: {} };
        const alternative = {
            slots: { helmet: { itemId: 7, drifIds: [60, 61] } },
            characterStats: {},
        };
        const initialEquipment = { ...equipment, requestData: original };
        useEquipment.mockReturnValue(initialEquipment);
        equipment.applyOptimizationSetup.mockReturnValue(true);
        equipment.runDrifOptimization.mockResolvedValue({
            ...optimizationResult,
            outcome: "VALID_BUILD",
            applied: true,
            nextVariants: [
                { main: true, bonusName: "Główny", setup: original, changes: [], statChanges: [] },
                { bonusName: "Dodatkowy drif", setup: alternative, changes: [], statChanges: [] },
            ],
        });
        const view = renderPanel();
        await user.click(await screen.findByText("Szansa na krytyk"));
        await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));
        expect(await screen.findByText("Ten układ jest obecnie założony.")).toBeVisible();
        await user.click(screen.getByRole("button", { name: /Dodatkowy drif/ }));
        expect(screen.getByText(/Ekwipunek pozostaje bez zmian/)).toBeVisible();
        expect(screen.getByText("Drify w układzie").previousElementSibling).toHaveTextContent("2");
        await user.click(screen.getByRole("button", { name: "Zastosuj wybrany wariant" }));
        useEquipment.mockReturnValue({ ...initialEquipment, requestData: alternative });
        view.rerender(
            <OptimizerPanel optimizerSettings={settings} onOptimizerSettingsChange={vi.fn()} />
        );
        expect(screen.getByText("Ten układ jest obecnie założony.")).toBeVisible();
        expect(screen.queryByText(/Ekwipunek pozostaje bez zmian/)).not.toBeInTheDocument();
    });

    it.each(["build", "character", "slot lock", "drif lock", "applied build", "selected variant"])(
        "checks advanced variant freshness after changing %s",
        async (change) => {
            const user = userEvent.setup();
            const original = { slots: { helmet: { itemId: 7 } }, characterStats: { Siła: 100 } };
            const setup = { slots: { helmet: { itemId: 10 } } };
            const optimized = { helmet: { itemId: 9 } };
            const initialEquipment = { ...equipment, requestData: original };
            equipment.runDrifOptimization.mockResolvedValue({
                ...optimizationResult,
                baselineSignature: advisorBuildSignature(original.slots),
                appliedSignature: advisorBuildSignature(optimized),
                baselineConstraintsSignature: JSON.stringify({
                    characterStats: original.characterStats,
                    lockedSlots: [],
                    lockedDrifs: {},
                }),
                nextVariants: [
                    {
                        bonusName: "Alternatywa krytyczna",
                        finalValue: 40,
                        variantValue: 45,
                        gain: 5,
                        totalLoss: 1,
                        changeCount: 1,
                        changes: [],
                        statChanges: [],
                        setup,
                    },
                ],
            });
            useEquipment.mockReturnValue(initialEquipment);
            const view = renderPanel();
            await user.click(await screen.findByText("Szansa na krytyk"));
            await user.click(screen.getByRole("button", { name: /Uruchom optymalizację/i }));
            await user.click(await screen.findByRole("button", { name: /Alternatywa krytyczna/i }));
            useEquipment.mockReturnValue({
                ...initialEquipment,
                ...(change === "build"
                    ? { requestData: { ...original, slots: { helmet: { itemId: 12 } } } }
                    : {}),
                ...(change === "character"
                    ? { requestData: { ...original, characterStats: { Siła: 200 } } }
                    : {}),
                ...(change === "slot lock" ? { lockedSlots: ["helmet"] } : {}),
                ...(change === "drif lock" ? { lockedDrifs: { helmet: [0] } } : {}),
                ...(change === "applied build"
                    ? { requestData: { ...original, slots: optimized } }
                    : {}),
                ...(change === "selected variant"
                    ? { requestData: { ...original, slots: setup.slots } }
                    : {}),
            });
            view.rerender(
                <OptimizerPanel optimizerSettings={settings} onOptimizerSettingsChange={vi.fn()} />
            );
            await user.click(screen.getByRole("button", { name: /Zastosuj wybrany wariant/i }));
            if (["applied build", "selected variant"].includes(change)) {
                expect(equipment.applyOptimizationSetup).toHaveBeenCalledWith(setup, undefined);
            } else {
                expect(equipment.applyOptimizationSetup).not.toHaveBeenCalled();
                expect(screen.getByRole("alert")).toHaveTextContent(
                    "Build lub blokady zmieniły się od obliczeń."
                );
            }
        }
    );

    it("switches to advisor mode through the visible mode selector", async () => {
        const user = userEvent.setup();
        const onSettingsChange = vi.fn();
        renderPanel(onSettingsChange);

        await user.click(screen.getByRole("button", { name: /Doradca/i }));

        expect(onSettingsChange).toHaveBeenCalledWith({ ...settings, mode: "ADVISOR" });
    });

    it("builds an advisor request and applies a recommendation for the unchanged build", async () => {
        const user = userEvent.setup();
        const currentSlots = {
            helmet: {
                itemId: 1,
                itemStars: 1,
                orbIds: [],
                orbLevels: [],
                drifIds: [],
                drifLevels: {},
            },
        };
        const recommendedSetup = {
            slots: { ...currentSlots, helmet: { ...currentSlots.helmet, itemStars: 2 } },
        };
        const calculationResult = {
            stats: { CRITICAL_CHANCE: "12%" },
            drifCategories: { CRITICAL_CHANCE: "OFFENSIVE" },
            orbBonusTypes: [],
        };
        const recommendation = {
            ...optimizationResult,
            baselineSignature: advisorBuildSignature(currentSlots),
            nextVariants: [
                {
                    bonusName: "Lepszy krytyk",
                    finalValue: 10,
                    variantValue: 12,
                    gain: 2,
                    advisorGain: 2,
                    changeCount: 1,
                    changes: [],
                    statChanges: [],
                    setup: recommendedSetup,
                    calculationResult,
                },
            ],
        };
        const advisorEquipment = {
            ...equipment,
            requestData: { slots: currentSlots, characterStats: { Siła: 100 } },
            data: { items: [], drifs: [], orbs: [] },
            stats: { CRITICAL_CHANCE: "10%" },
            calculateStats: vi.fn(),
            cancelDrifOptimization: vi.fn(),
            runDrifOptimization: vi.fn().mockResolvedValue(recommendation),
            applyOptimizationSetup: vi.fn(() => true),
        };
        useEquipment.mockReturnValue(advisorEquipment);
        render(
            <OptimizerPanel
                optimizerSettings={{
                    ...settings,
                    mode: "ADVISOR",
                    advisorGoal: "CRITICAL_CHANCE",
                    advisorProfession: "PHYSICAL",
                    advisorSearch: { targetMode: "GAIN", target: "2", maxActions: 2 },
                    advisorAllowedChanges: { stars: true },
                    advisorProtectedModifiers: {},
                }}
                onOptimizerSettingsChange={vi.fn()}
            />
        );

        await user.click(screen.getByRole("button", { name: /Blokady i wykluczenia/ }));
        const locks = screen.getByRole("region", { name: "Blokady buildu" });
        expect(locks).toBeVisible();
        await user.click(within(locks).getByRole("button", { name: "Wykluczenia Doradcy" }));
        expect(within(locks).getByLabelText("Nie proponuj przedmiotu")).toBeVisible();
        expect(within(locks).getByLabelText("Nie kupuj typu drifa")).toBeVisible();
        await user.click(screen.getByRole("button", { name: "ANALIZUJ BUILD" }));
        await screen.findByRole("button", { name: /Lepszy krytyk/i });
        expect(advisorEquipment.runDrifOptimization).toHaveBeenCalledWith({
            mode: "ADVISOR",
            priorities: { CRITICAL_CHANCE: 30 },
            characterStats: { Siła: 100 },
            advisor: expect.objectContaining({
                goal: "CRITICAL_CHANCE",
                profession: "PHYSICAL",
                targetGain: 2,
                maxActions: 2,
            }),
        });

        await user.click(screen.getByRole("button", { name: /Zastosuj wybrany wariant/i }));
        expect(advisorEquipment.applyOptimizationSetup).toHaveBeenCalledWith(
            recommendedSetup,
            calculationResult
        );
    });

    it("refreshes missing advisor stats and rejects stale recommendations", async () => {
        const user = userEvent.setup();
        const calculateStats = vi.fn();
        const applyOptimizationSetup = vi.fn();
        const advisorEquipment = {
            ...equipment,
            requestData: { slots: { helmet: { itemId: 1 } }, characterStats: {} },
            data: { items: [], drifs: [], orbs: [] },
            stats: null,
            calculateStats,
            cancelDrifOptimization: vi.fn(),
            applyOptimizationSetup,
            runDrifOptimization: vi.fn().mockResolvedValue({
                ...optimizationResult,
                baselineSignature: "stary-build",
                nextVariants: [
                    {
                        bonusName: "Nieaktualny plan",
                        finalValue: 0,
                        variantValue: 1,
                        advisorGain: 1,
                        changeCount: 1,
                        changes: [],
                        statChanges: [],
                        setup: { slots: { helmet: { itemId: 2 } } },
                    },
                ],
            }),
        };
        useEquipment.mockReturnValue(advisorEquipment);
        render(
            <OptimizerPanel
                optimizerSettings={{ ...settings, mode: "ADVISOR" }}
                onOptimizerSettingsChange={vi.fn()}
            />
        );

        expect(calculateStats).toHaveBeenCalledOnce();
        await user.click(screen.getByRole("button", { name: "ANALIZUJ BUILD" }));
        await user.click(await screen.findByRole("button", { name: /Zastosuj wybrany wariant/i }));

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Build zmienił się od analizy. Uruchom Doradcę ponownie."
        );
        expect(applyOptimizationSetup).not.toHaveBeenCalled();
    });

    it("reports a failed advisor cancellation while preserving the running request", async () => {
        let finish;
        const cancelDrifOptimization = vi.fn().mockRejectedValue(new Error("network"));
        const runDrifOptimization = vi.fn(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                })
        );
        useEquipment.mockReturnValue({
            ...equipment,
            data: { items: [], drifs: [], orbs: [] },
            stats: { CRITICAL_CHANCE: "10%" },
            calculateStats: vi.fn(),
            cancelDrifOptimization,
            runDrifOptimization,
        });
        render(
            <OptimizerPanel
                optimizerSettings={{ ...settings, mode: "ADVISOR" }}
                onOptimizerSettingsChange={vi.fn()}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: "ANALIZUJ BUILD" }));
        await userEvent.click(
            await screen.findByRole("button", { name: /Zatrzymaj i pokaż znalezione plany/i })
        );

        expect(cancelDrifOptimization).toHaveBeenCalledOnce();
        expect(screen.getByRole("alert")).toHaveTextContent(
            "Nie udało się zatrzymać analizy. Zakończy się po upływie limitu czasu."
        );
        await act(async () => finish(optimizationResult));
    });
});
