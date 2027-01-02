import { buildReorganizationConfiguration } from "./reorganization/reorganizationConfiguration";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useEquipment } from "../../shared/state/EquipmentContext";
import {
    createModifierDetailsCalculator,
    calculatePlacedDrifCounts,
    getDrifPenaltyMultiplier,
} from "./optimizerDomain";
import {
    createOptimizerConfigPayload,
    mergeOptimizerSettings,
    parseOptimizerConfigPayload,
} from "./optimizerConfiguration";
import {
    buildOptimizationConfig,
    findInvalidPercentageTarget,
    findInvalidSizeConstraint,
} from "./optimizerRequest";
import { useOptimizerPriorities } from "./useOptimizerPriorities";
import { useOptimizationRun } from "./useOptimizationRun";
import { useOptimizerConfigFiles } from "./useOptimizerConfigFiles";
import { createRecommendationChanges } from "./advisor/optimizerRecommendation";
import { buildAdvisorConfiguration } from "./advisor/advisorConfiguration";
import { advisorBuildSignature } from "./advisor/advisorBuildSignature";
import {
    preserveOptimizerDraft,
    readOptimizerDraft,
    readOptimizerDraftRaw,
    writeOptimizerDraft,
} from "../../app/storage/workingDraftStorage";
import { useWorkingDraftSave } from "../../app/storage/useWorkingDraftSave";
import { equipmentRequestIdentity } from "../../shared/domain/equipment/equipmentRequestIdentity";
import { useOptimizerLabels } from "./useOptimizerLabels";
import { reorganizationPreflight } from "./reorganization/reorganizationPreflight";

/** Shared optimizer workflow; presentation changes never remount the current run. */
export const useOptimizerWorkspace = ({ optimizerSettings, onOptimizerSettingsChange }) => {
    const {
        gameRules,
        drifCategories,
        runDrifOptimization,
        cancelDrifOptimization,
        invalidateDrifOptimization,
        requestData,
        backpack,
        data,
        lockedSlots,
        lockedDrifs,
        toggleSlotLock,
        toggleDrifLock,
        applyOptimizationSetup,
        stats,
        calculateStats,
        canUndoReorganization,
        reorganizationUndoWarning,
        undoReorganization,
        createBuildSnapshot,
    } = useEquipment();

    const labels = useOptimizerLabels(gameRules, data.drifs);
    const {
        prioritizedBonuses,
        displayedPriorities,
        availableBonuses,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        prioritySortDirection,
        categorySorted,
        hiddenPriorityCategories,
        priorityCategoryCounts,
        expandedPriorities,
        selectBonus,
        removeBonus,
        clearAll,
        updateBonus,
        sortByPriority,
        toggleCategorySorting,
        togglePriorityCategory,
        showAllPriorityCategories,
        toggleExpanded,
        toggleAllExpanded,
        replaceConfiguration,
    } = useOptimizerPriorities(gameRules, labels);
    const {
        isOptimizing,
        elapsedSeconds: optimizationElapsedSeconds,
        startedAt: optimizationStartedAt,
        lastDurationSeconds: lastOptimizationDurationSeconds,
        status: optimizationStatus,
        analysisInput,
        activeVariantIndex,
        setActiveVariantIndex,
        reset: resetRunReport,
        run: runOptimization,
    } = useOptimizationRun(runDrifOptimization, undefined, createBuildSnapshot);
    const resetOptimization = useCallback(() => {
        invalidateDrifOptimization?.();
        resetRunReport();
    }, [invalidateDrifOptimization, resetRunReport]);
    const [notice, setNotice] = useState(null);
    const draftRestoredRef = useRef(false);
    const rejectedDraft = useRef(null);
    const pendingMigrationNotice = useRef(null);
    const [draftReady, setDraftReady] = useState(false);
    const [draftRecoveryRaw, setDraftRecoveryRaw] = useState(null);
    useEffect(() => {
        if (!gameRules?.bonusTranslations) return;
        let active = true;
        if (!draftRestoredRef.current) {
            draftRestoredRef.current = true;
            const savedDraft = readOptimizerDraft();
            if (savedDraft) {
                try {
                    const imported = parseOptimizerConfigPayload(savedDraft, gameRules);
                    replaceConfiguration(imported);
                    onOptimizerSettingsChange((previous) =>
                        mergeOptimizerSettings(previous, imported)
                    );
                    pendingMigrationNotice.current = imported.migrationNotice;
                } catch {
                    // Keep the exact original available before autosaving defaults.
                    rejectedDraft.current = { raw: readOptimizerDraftRaw() };
                }
            } else {
                const raw = readOptimizerDraftRaw();
                if (raw != null) rejectedDraft.current = { raw };
            }
        }
        // Let the imported priorities and parent settings commit before automatic saving.
        queueMicrotask(() => {
            if (!active) return;
            if (pendingMigrationNotice.current) {
                setNotice({ type: "warning", message: pendingMigrationNotice.current });
                pendingMigrationNotice.current = null;
            }
            if (rejectedDraft.current?.raw != null) setDraftRecoveryRaw(rejectedDraft.current.raw);
            setDraftReady(true);
        });
        return () => {
            active = false;
        };
    }, [gameRules, onOptimizerSettingsChange, replaceConfiguration]);
    const workingDraft = useMemo(
        () => createOptimizerConfigPayload(prioritizedBonuses, optimizerSettings),
        [optimizerSettings, prioritizedBonuses]
    );
    const saveDraft = useCallback((value) => {
        if (rejectedDraft.current) {
            const { raw } = rejectedDraft.current;
            if (raw == null || readOptimizerDraftRaw() !== raw || !preserveOptimizerDraft())
                return false;
            rejectedDraft.current = null;
        }
        return writeOptimizerDraft(value);
    }, []);
    const draftSave = useWorkingDraftSave(saveDraft, workingDraft, draftReady);
    useLayoutEffect(
        () => resetOptimization(),
        [
            optimizerSettings.mode,
            optimizerSettings.configurationMode,
            optimizerSettings.reorganization,
            optimizerSettings.advisorExclusions,
            optimizerSettings.advisorProfession,
            resetOptimization,
        ]
    );
    useEffect(() => {
        if (["ADVISOR", "REORGANIZE"].includes(optimizerSettings.mode) && !stats && calculateStats)
            calculateStats();
    }, [calculateStats, optimizerSettings.mode, stats]);
    const configFiles = useOptimizerConfigFiles({
        priorities: prioritizedBonuses,
        settings: optimizerSettings,
        gameRules,
        replaceConfiguration,
        onSettingsChange: onOptimizerSettingsChange,
        onNotice: setNotice,
    });
    const calculateDetails = useMemo(
        () =>
            createModifierDetailsCalculator({
                slots: requestData.slots,
                drifs: data.drifs,
                items: data.items,
                gameRules,
            }),
        [data.drifs, data.items, gameRules, requestData.slots]
    );
    const currentModDetails = useMemo(
        () => prioritizedBonuses.map(calculateDetails),
        [calculateDetails, prioritizedBonuses]
    );
    const activeVariant = optimizationStatus?.nextVariants?.[activeVariantIndex];
    const reportModDetails = useMemo(() => {
        const counts = activeVariant?.setup?.slots
            ? calculatePlacedDrifCounts(activeVariant.setup.slots, data.drifs)
            : null;
        return (optimizationStatus?.goalResults || []).map((goal) => {
            const count =
                activeVariant?.advisorCounts?.[goal.statKey] ??
                counts?.[goal.statKey] ??
                (counts ? 0 : goal.placedCount);
            return {
                key: goal.statKey,
                count,
                penaltyPercent:
                    (1 - getDrifPenaltyMultiplier(count, gameRules.drifPenaltyMultipliers)) * 100,
            };
        });
    }, [
        activeVariant,
        data.drifs,
        gameRules.drifPenaltyMultipliers,
        optimizationStatus?.goalResults,
    ]);
    const displayedVariant = useMemo(() => {
        if (optimizerSettings.mode !== "ADVISOR" || !activeVariant?.setup) return activeVariant;
        return {
            ...activeVariant,
            changes: createRecommendationChanges({
                currentSlots: requestData.slots,
                suggestedSlots: activeVariant.setup?.slots,
                items: data.items,
                drifs: data.drifs,
                orbs: data.orbs,
            }),
        };
    }, [
        activeVariant,
        data.drifs,
        data.items,
        data.orbs,
        optimizerSettings.mode,
        requestData.slots,
    ]);
    const displayedStatus = useMemo(() => {
        if (
            !optimizationStatus ||
            !activeVariant?.setup?.slots ||
            optimizationStatus.applied == null ||
            ["INVALID_INPUT", "NO_BUILD_FOUND"].includes(optimizationStatus.outcome)
        )
            return optimizationStatus;
        return {
            ...optimizationStatus,
            drifsPlaced: Object.values(activeVariant.setup.slots).reduce(
                (count, slot) => count + (slot?.drifIds || []).filter(Boolean).length,
                0
            ),
            applied:
                equipmentRequestIdentity(requestData) ===
                equipmentRequestIdentity({
                    slots: activeVariant.setup.slots,
                    characterStats:
                        activeVariant.setup.characterStats || requestData.characterStats,
                }),
        };
    }, [activeVariant, optimizationStatus, requestData]);

    /** Builds the request and starts the backend optimization process. */
    const handleOptimizeClick = async () => {
        setNotice(null);
        if (optimizerSettings.mode === "ADVISOR") {
            try {
                await runOptimization(
                    buildAdvisorConfiguration(
                        optimizerSettings,
                        stats,
                        gameRules,
                        requestData.characterStats
                    )
                );
            } catch (error) {
                setNotice({ type: "error", message: error.message });
            }
            return;
        }
        if (optimizerSettings.mode === "REORGANIZE") {
            try {
                if (reorganizationCheck.blocked || reorganizationCheck.alreadySatisfied) {
                    setNotice({
                        type: reorganizationCheck.blocked ? "error" : "success",
                        message: reorganizationCheck.message,
                    });
                    return;
                }
                await runOptimization(
                    buildReorganizationConfiguration(optimizerSettings, {
                        slots: requestData.slots,
                        data,
                        lockedSlots,
                        lockedDrifs,
                        backpack,
                        gameRules,
                    })
                );
            } catch (error) {
                setNotice({ type: "error", message: error.message });
            }
            return;
        }
        if (prioritizedBonuses.length === 0) return;
        const invalidPercentageTarget = findInvalidPercentageTarget(prioritizedBonuses);
        if (invalidPercentageTarget) {
            setNotice({
                type: "error",
                message: `Podaj poprawny, nieujemny procent dla: ${invalidPercentageTarget.value}.`,
            });
            return;
        }
        const invalidSizeConstraint = findInvalidSizeConstraint(prioritizedBonuses);
        if (invalidSizeConstraint) {
            setNotice({
                type: "error",
                message: `Zakresy rozmiarów są nieprawidłowe lub sprzeczne z łącznym limitem dla: ${invalidSizeConstraint.value}.`,
            });
            return;
        }
        const configuration = buildOptimizationConfig(prioritizedBonuses, {
            ...optimizerSettings,
            configurationMode: "ADVANCED",
        });
        await runOptimization(configuration);
    };

    /** Applies the explicitly selected result variant to the shared equipment build. */
    const handleApplyVariant = (variant, variantIndex) => {
        if (
            optimizerSettings.mode === "REORGANIZE" ||
            Array.isArray(optimizationStatus?.backpackDrifUsages)
        ) {
            if (optimizationStatus?.appliedSignature !== advisorBuildSignature(requestData.slots)) {
                setNotice({
                    type: "error",
                    message:
                        optimizerSettings.mode === "REORGANIZE"
                            ? "Build zmienił się. Uruchom reorganizację ponownie."
                            : "Build zmienił się. Uruchom optymalizację ponownie.",
                });
            } else {
                setActiveVariantIndex(variantIndex);
            }
            return;
        }
        if (optimizationStatus?.baselineSignature) {
            const current = advisorBuildSignature(requestData.slots);
            const constraints = JSON.stringify({
                characterStats: requestData.characterStats || {},
                lockedSlots,
                lockedDrifs,
            });
            if (
                (optimizationStatus.baselineConstraintsSignature &&
                    constraints !== optimizationStatus.baselineConstraintsSignature) ||
                (current !== optimizationStatus.baselineSignature &&
                    current !== optimizationStatus.appliedSignature &&
                    !optimizationStatus.nextVariants?.some(
                        (v) => advisorBuildSignature(v.setup?.slots) === current
                    ))
            ) {
                setNotice({
                    type: "error",
                    message:
                        optimizerSettings.mode === "ADVISOR"
                            ? "Build zmienił się od analizy. Uruchom Doradcę ponownie."
                            : "Build lub blokady zmieniły się od obliczeń. Uruchom optymalizację ponownie.",
                });
                return;
            }
        }
        if (applyOptimizationSetup(variant?.setup, variant?.calculationResult)) {
            setActiveVariantIndex(variantIndex);
        }
    };

    const handleCancel = async () => {
        try {
            await cancelDrifOptimization?.();
        } catch {
            setNotice({
                type: "error",
                message: "Nie udało się zatrzymać analizy. Zakończy się po upływie limitu czasu.",
            });
        }
    };
    const reorganizationCheck =
        optimizerSettings.mode === "REORGANIZE"
            ? reorganizationPreflight(optimizerSettings, {
                  slots: requestData.slots,
                  data,
                  lockedSlots,
                  lockedDrifs,
                  backpack,
                  gameRules,
              })
            : {};
    const handleUndoReorganization = () => {
        try {
            if (undoReorganization?.()) {
                resetOptimization();
                setNotice({
                    type: "success",
                    message: "Cofnięto reorganizację ekwipunku i plecaka.",
                });
            }
        } catch (error) {
            setNotice({ type: "error", message: error.message });
        }
    };
    return {
        analysisDocument: { input: analysisInput, status: optimizationStatus },
        reorganizationCheck,
        canUndoReorganization,
        reorganizationUndoWarning,
        handleUndoReorganization,
        labels,
        gameRules,
        drifCategories,
        requestData,
        data,
        lockedSlots,
        lockedDrifs,
        toggleSlotLock,
        toggleDrifLock,
        stats,
        prioritizedBonuses,
        displayedPriorities,
        availableBonuses,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        prioritySortDirection,
        categorySorted,
        hiddenPriorityCategories,
        priorityCategoryCounts,
        expandedPriorities,
        selectBonus,
        removeBonus,
        clearAll,
        updateBonus,
        sortByPriority,
        toggleCategorySorting,
        togglePriorityCategory,
        showAllPriorityCategories,
        toggleExpanded,
        toggleAllExpanded,
        isOptimizing,
        optimizationElapsedSeconds,
        optimizationStartedAt,
        lastOptimizationDurationSeconds,
        optimizationStatus,
        displayedStatus,
        activeVariantIndex,
        setActiveVariantIndex,
        notice,
        setNotice,
        configFiles,
        draftSave,
        draftRecoveryRaw,
        dismissDraftRecovery: () => setDraftRecoveryRaw(null),
        currentModDetails,
        reportModDetails,
        displayedVariant,
        handleOptimizeClick,
        handleApplyVariant,
        handleCancel,
    };
};
