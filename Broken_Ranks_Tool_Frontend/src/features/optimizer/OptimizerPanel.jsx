import { useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import AppNotice from "../../shared/ui/AppNotice";
import DraftSaveWarning from "../../shared/ui/DraftSaveWarning";
import OptimizerMobileNavigation from "./OptimizerMobileNavigation";
import OptimizerSettingsPanel from "./OptimizerSettingsPanel";
import AdvisorGoalsPanel from "./advisor/AdvisorGoalsPanel";
import { OptimizerWorkflowIntro, OptimizerPhaseHeading } from "./OptimizerWorkflow";
import { optimizerWorkflow } from "./optimizerWorkflowCopy";
import OptimizerLocksColumn from "./OptimizerLocksColumn";
import OptimizerGoalsColumn from "./OptimizerGoalsColumn";
import ReorganizationGoalsPanel from "./reorganization/ReorganizationGoalsPanel";
import OptimizerReportColumn from "./OptimizerReportColumn";
import OptimizerRunAction from "./OptimizerRunAction";
import { useOptimizerWorkspace } from "./useOptimizerWorkspace";
import { OptimizerLabelContext } from "./optimizerLabelContext";
import HelpButton from "../help/HelpButton";
import HelpHint from "../help/HelpHint";
import AnalysisArchive from "./archive/AnalysisArchive";
import AdvisorExclusions from "./advisor/AdvisorExclusions";
import { useProfessionOptimizerSettings } from "./useProfessionOptimizerSettings";

/** Desktop composition of equipment locks, goals, results, and execution controls. */
const OptimizerPanel = ({
    optimizerSettings: storedSettings,
    onOptimizerSettingsChange: onSettingsChange,
    overview,
}) => {
    const [optimizerSettings, onOptimizerSettingsChange] = useProfessionOptimizerSettings(
        storedSettings,
        onSettingsChange
    );
    const {
        labels,
        analysisDocument,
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
        currentModDetails,
        reportModDetails,
        displayedVariant,
        handleOptimizeClick,
        handleApplyVariant,
        handleCancel,
        reorganizationCheck,
        canUndoReorganization,
        reorganizationUndoWarning,
        handleUndoReorganization,
    } = useOptimizerWorkspace({ optimizerSettings, onOptimizerSettingsChange });
    const [activeMobileColumn, setActiveMobileColumn] = useState("priorities");
    const [locksOpen, setLocksOpen] = useState(true);
    const locksId = useId();
    const goalsHeading = useRef(null);
    const goalsColumn = useRef(null);
    const optionsColumn = useRef(null);
    const resultHeading = useRef(null);
    const { t } = useTranslation();
    const lockCount =
        (lockedSlots?.length ?? 0) +
        Object.values(lockedDrifs || {}).reduce(
            (count, indexes) => count + (indexes?.length ?? 0),
            0
        );
    const showLocks = locksOpen || activeMobileColumn === "slots";
    const advisory = optimizerSettings.mode === "ADVISOR";
    const workflow = optimizerWorkflow(optimizerSettings.mode);
    // Match the independently laid-out options column, not the result report
    // (which may be arbitrarily tall). Collapsing/expanding locks or resizing
    // updates the scrollable goals workspace without touching result state.
    useLayoutEffect(() => {
        if (optimizerSettings.mode !== "BUILD_FROM_SCRATCH") return;
        const goals = goalsColumn.current;
        const options = optionsColumn.current;
        if (!goals || !options) return;
        const align = () => {
            goals.style.setProperty(
                "--optimizer-options-height",
                `${options.getBoundingClientRect().height}px`
            );
        };
        align();
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(align);
        observer?.observe(options);
        return () => {
            observer?.disconnect();
            goals.style.removeProperty("--optimizer-options-height");
        };
    }, [optimizerSettings.mode]);
    const jump = (heading) => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
    };
    const selectColumn = (column) => {
        setActiveMobileColumn(column);
        if (column === "slots") setLocksOpen(true);
        if (column === "result") jump(resultHeading);
        if (["bonuses", "priorities"].includes(column)) jump(goalsHeading);
    };
    return (
        <OptimizerLabelContext.Provider value={labels}>
            <div
                className={`optimizer-console ${optimizerSettings.mode === "REORGANIZE" ? "is-reorganization" : advisory ? "is-advisor" : ""}`}
            >
                <OptimizerWorkflowIntro
                    settings={optimizerSettings}
                    onChange={onOptimizerSettingsChange}
                    disabled={isOptimizing}
                    onPick={() => setActiveMobileColumn("priorities")}
                />
                <AppNotice
                    notice={
                        notice ? { ...notice, message: labels.formatText(notice.message) } : notice
                    }
                    onDismiss={() => setNotice(null)}
                />
                <DraftSaveWarning
                    failed={draftSave?.saveFailed}
                    message="Nie udało się automatycznie zapisać ustawień optymalizatora. Ponów zapis lub pobierz konfigurację do pliku."
                    onRetry={draftSave?.retrySave}
                    onDownload={configFiles.save}
                />
                <OptimizerMobileNavigation
                    activeColumn={activeMobileColumn}
                    priorityCount={prioritizedBonuses.length}
                    onChange={selectColumn}
                    mode={optimizerSettings.mode}
                />
                <div className="optimizer-main-grid optimizer-flow-grid">
                    <aside className="optimizer-flow-rail" aria-label={t("Źródło i uruchomienie")}>
                        {overview}
                        <section className="optimizer-flow-run-card">
                            <OptimizerPhaseHeading number="03" title="Uruchom zadanie" />
                            <div className="optimizer-flow-run-copy">
                                <strong>{t(workflow.title)}</strong>
                                <HelpButton
                                    compact
                                    topic={
                                        advisory
                                            ? "advisor"
                                            : optimizerSettings.mode === "REORGANIZE"
                                              ? "reorganization"
                                              : "optimizer"
                                    }
                                />
                            </div>
                            <div className="optimizer-run-bar optimizer-flow-run">
                                <OptimizerRunAction
                                    priorityCount={
                                        ["ADVISOR", "REORGANIZE"].includes(optimizerSettings.mode)
                                            ? 1
                                            : prioritizedBonuses.length
                                    }
                                    isOptimizing={isOptimizing}
                                    disabled={Boolean(
                                        optimizerSettings.mode === "REORGANIZE" &&
                                        (reorganizationCheck?.blocked ||
                                            reorganizationCheck?.alreadySatisfied ||
                                            (displayedStatus?.applied &&
                                                displayedStatus.reorganizationOptions &&
                                                displayedStatus.reorganizationOptions.task !==
                                                    "ARRANGE"))
                                    )}
                                    elapsedSeconds={optimizationElapsedSeconds}
                                    startedAt={optimizationStartedAt}
                                    hasResult={Boolean(optimizationStatus)}
                                    onRun={handleOptimizeClick}
                                    onCancel={handleCancel}
                                    mode={optimizerSettings.mode}
                                    backpackOnly={Boolean(optimizerSettings.backpackOnly)}
                                />
                            </div>
                            {!isOptimizing && optimizationStatus && (
                                <p className="optimizer-flow-result-ready" aria-live="polite">
                                    {t("Obliczenia zakończone.")}
                                </p>
                            )}
                            <button
                                type="button"
                                className="optimizer-flow-jump"
                                onClick={() => jump(resultHeading)}
                                aria-label={`${t("Wynik")}: ${t(isOptimizing ? "Śledź obliczenia" : "Przejdź do wyniku")}`}
                            >
                                {t("Wynik")} ↓
                            </button>
                        </section>
                    </aside>
                    <div
                        ref={goalsColumn}
                        className="optimizer-flow-configuration optimizer-flow-goals"
                    >
                        <OptimizerPhaseHeading
                            number="01"
                            title={workflow.goal}
                            description={workflow.description}
                            headingRef={goalsHeading}
                        />
                        <OptimizerGoalsColumn
                            activeMobileColumn={
                                activeMobileColumn === "bonuses" ? "bonuses" : "priorities"
                            }
                            advisorSection="goals"
                            settings={optimizerSettings}
                            onSettingsChange={onOptimizerSettingsChange}
                            stats={stats}
                            gameRules={gameRules}
                            priorities={displayedPriorities}
                            priorityCount={prioritizedBonuses.length}
                            availableBonuses={availableBonuses}
                            searchQuery={searchQuery}
                            selectedCategory={selectedCategory}
                            categoryLabels={drifCategories}
                            onSearchChange={setSearchQuery}
                            onCategoryChange={setSelectedCategory}
                            onSelectBonus={(bonus) => {
                                selectBonus(bonus);
                                setActiveMobileColumn("priorities");
                            }}
                            sortDirection={prioritySortDirection}
                            categorySorted={categorySorted}
                            hiddenPriorityCategories={hiddenPriorityCategories}
                            priorityCategoryCounts={priorityCategoryCounts}
                            expandedPriorities={expandedPriorities}
                            currentDetails={currentModDetails}
                            onTogglePriority={toggleExpanded}
                            onRemovePriority={removeBonus}
                            onUpdatePriority={updateBonus}
                            configFiles={configFiles}
                            onSort={sortByPriority}
                            onSortCategories={toggleCategorySorting}
                            onTogglePriorityCategory={togglePriorityCategory}
                            onShowAllPriorityCategories={showAllPriorityCategories}
                            onToggleExpanded={toggleAllExpanded}
                            onClear={clearAll}
                            isOptimizing={isOptimizing}
                            reorganizationStatus={displayedStatus}
                        />
                    </div>
                    <div
                        ref={optionsColumn}
                        className="optimizer-flow-configuration optimizer-flow-options"
                    >
                        <OptimizerPhaseHeading
                            number="02"
                            title="Ustawienia i ograniczenia"
                            description={workflow.options}
                        />
                        <OptimizerSettingsPanel
                            settings={optimizerSettings}
                            onChange={onOptimizerSettingsChange}
                            section="options"
                        />
                        {advisory && (
                            <section
                                className="optimizer-flow-advisor-changes"
                                aria-label={t("Dozwolone zmiany")}
                            >
                                <h3 className="sr-only">{t("Dozwolone zmiany")}</h3>
                                <AdvisorGoalsPanel
                                    section="changes"
                                    stats={stats || {}}
                                    gameRules={gameRules}
                                    settings={optimizerSettings}
                                    onChange={onOptimizerSettingsChange}
                                />
                            </section>
                        )}
                        {optimizerSettings.mode === "REORGANIZE" && (
                            <ReorganizationGoalsPanel
                                section="constraints"
                                settings={optimizerSettings}
                                onChange={onOptimizerSettingsChange}
                                disabled={isOptimizing}
                                result={displayedStatus}
                            />
                        )}
                        <div className="optimizer-lock-toolbar">
                            <button
                                type="button"
                                className="optimizer-locks-disclosure"
                                aria-expanded={showLocks}
                                aria-controls={locksId}
                                onClick={() => {
                                    setLocksOpen(!showLocks);
                                    if (activeMobileColumn === "slots")
                                        setActiveMobileColumn("priorities");
                                }}
                            >
                                <span aria-hidden="true">{showLocks ? "−" : "+"}</span>
                                {t(advisory ? "Blokady i wykluczenia" : "Blokady opcjonalne")} (
                                {lockCount})
                            </button>
                            <HelpHint kind="locks" label="Blokady" />
                        </div>
                        <div id={locksId} className="optimizer-locks-region" hidden={!showLocks}>
                            <OptimizerLocksColumn
                                compactHeading
                                active
                                slots={requestData.slots}
                                items={data.items}
                                drifs={data.drifs}
                                lockedSlots={lockedSlots}
                                lockedDrifs={lockedDrifs}
                                onToggleSlot={toggleSlotLock}
                                onToggleDrif={toggleDrifLock}
                                mode={optimizerSettings.mode}
                                exclusions={
                                    optimizerSettings.mode === "ADVISOR" && (
                                        <AdvisorExclusions
                                            settings={optimizerSettings}
                                            onChange={onOptimizerSettingsChange}
                                            data={data}
                                            gameRules={gameRules}
                                        />
                                    )
                                }
                            />
                        </div>
                    </div>
                    <section className="optimizer-flow-result" aria-label={t("Wynik i archiwum")}>
                        <OptimizerPhaseHeading
                            number="04"
                            title="Wynik"
                            description={workflow.result}
                            headingRef={resultHeading}
                        >
                            <button
                                type="button"
                                className="optimizer-flow-jump"
                                onClick={() => jump(goalsHeading)}
                                aria-label={`${t("Cele")}: ${t("Wróć do ustawień zadania")}`}
                            >
                                ↑ {t("Cele")}
                            </button>
                        </OptimizerPhaseHeading>
                        <OptimizerReportColumn
                            archive={
                                <AnalysisArchive
                                    document={analysisDocument}
                                    busy={isOptimizing}
                                    data={data}
                                    gameRules={gameRules}
                                />
                            }
                            active
                            advisory={optimizerSettings.mode === "ADVISOR"}
                            isOptimizing={isOptimizing}
                            elapsedSeconds={optimizationElapsedSeconds}
                            startedAt={optimizationStartedAt}
                            status={displayedStatus}
                            lastDurationSeconds={lastOptimizationDurationSeconds}
                            currentDetails={reportModDetails}
                            displayedVariant={displayedVariant}
                            maxCaps={gameRules?.drifMaxCaps}
                            translations={gameRules?.bonusTranslations}
                            activeVariantIndex={activeVariantIndex}
                            onSelectVariant={(_variant, variantIndex) =>
                                setActiveVariantIndex(variantIndex)
                            }
                            onApplyVariant={handleApplyVariant}
                            canUndoReorganization={canUndoReorganization}
                            reorganizationUndoWarning={reorganizationUndoWarning}
                            onUndoReorganization={handleUndoReorganization}
                        />
                    </section>
                </div>
            </div>
        </OptimizerLabelContext.Provider>
    );
};

export default OptimizerPanel;
