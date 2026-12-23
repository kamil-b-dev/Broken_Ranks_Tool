import ReorganizationGoalsPanel from "../reorganization/ReorganizationGoalsPanel";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import "../styles/optimizer-shell.css";
import "../styles/optimizer-goals.css";
import "../styles/optimizer-report.css";
import "../styles/optimizer-results.css";
import { useEffect, useId, useRef } from "react";
import { useCalculationCooldown } from "../../../shared/api/useCalculationCooldown";
import CalculationCooldownNotice from "../../../shared/ui/CalculationCooldownNotice";
import AppNotice from "../../../shared/ui/AppNotice";
import DraftSaveWarning from "../../../shared/ui/DraftSaveWarning";
import { useOptimizerWorkspace } from "../useOptimizerWorkspace";
import AdvisorGoalsPanel from "../advisor/AdvisorGoalsPanel";
import SimpleProfileGoalsPanel from "../simple-profile/SimpleProfileGoalsPanel";
import OptimizerLocksColumn from "../OptimizerLocksColumn";
import OptimizerPriorityList from "../OptimizerPriorityList";
import OptimizerPriorityToolbar from "../OptimizerPriorityToolbar";
import MobileBonusPicker from "./MobileBonusPicker";
import MobileOptimizerOptions from "./MobileOptimizerOptions";
import MobileOptimizerReport from "./MobileOptimizerReport";
import { useMobileOptimizerNavigation } from "./useMobileOptimizerNavigation";
import "./mobile-optimizer.css";
import OptimizationElapsedTime from "../OptimizationElapsedTime";
import { OptimizerLabelContext } from "../optimizerLabelContext";
import HelpButton from "../../help/HelpButton";
import AdvisorExclusions from "../advisor/AdvisorExclusions";
import { useProfessionOptimizerSettings } from "../useProfessionOptimizerSettings";
import { optimizerRunHint } from "../optimizerModeCopy";
import OptimizerSettingsPanel from "../OptimizerSettingsPanel";
import { OptimizerWorkflowIntro, OptimizerPhaseHeading } from "../OptimizerWorkflow";
import { optimizerWorkflow } from "../optimizerWorkflowCopy";
import OptimizerOverviewBar from "../OptimizerOverviewBar";

export default function MobileOptimizerWorkspace({
    settings: storedSettings,
    onSettingsChange: changeSettings,
    onBackToBuilder,
}) {
    const [settings, onSettingsChange] = useProfessionOptimizerSettings(
        storedSettings,
        changeSettings
    );
    const { t } = useTranslation();
    const cooldownSeconds = useCalculationCooldown();
    const cooldownId = useId();
    const hintId = useId();

    const model = useOptimizerWorkspace({
        optimizerSettings: settings,
        onOptimizerSettingsChange: onSettingsChange,
    });
    const advisory = settings.mode === "ADVISOR";
    const reorganize = settings.mode === "REORGANIZE";
    const simple = !advisory && !reorganize && settings.configurationMode === "SIMPLE";
    const navigation = useMobileOptimizerNavigation(advisory);
    const heading = useRef(null);
    const goalsHeading = useRef(null);
    const changesHeading = useRef(null);
    const locksHeading = useRef(null);
    const resultHeading = useRef(null);
    const bonusOpener = useRef(null);
    const mode = reorganize ? "REORGANIZE" : advisory ? "ADVISOR" : simple ? "SIMPLE" : "ADVANCED";
    const workflow = optimizerWorkflow(settings.mode);
    const showingResult = navigation.section === "result";
    const sections = [
        ["goals", advisory ? "Cel i ochrony" : simple ? "Profil" : "Cele"],
        ...(advisory ? [["changes", "Dozwolone zmiany"]] : []),
        ["locks", advisory ? "Build i blokady" : "Blokady"],
        ["result", advisory ? "Porady" : "Wynik"],
    ];
    useEffect(() => {
        const target = {
            goals: goalsHeading,
            changes: changesHeading,
            locks: locksHeading,
            result: resultHeading,
        }[navigation.section]?.current;
        if (target && navigation.section !== "goals") {
            target.focus({ preventScroll: true });
            target.scrollIntoView?.({ block: "start", behavior: "instant" });
        } else {
            heading.current?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: "instant" });
        }
    }, [navigation.section, mode]);
    return (
        <OptimizerLabelContext.Provider value={model.labels}>
            <main id="workspace-content" className="mobile-optimizer">
                <header className="mobile-page-title">
                    <div>
                        <h1 ref={heading} tabIndex={-1}>
                            {t(
                                reorganize
                                    ? "Reorganizacja"
                                    : advisory
                                      ? "Doradca"
                                      : "Optymalizator"
                            )}
                        </h1>
                    </div>
                    <HelpButton
                        compact
                        topic={advisory ? "advisor" : reorganize ? "reorganization" : "optimizer"}
                    />
                </header>
                <OptimizerWorkflowIntro
                    settings={settings}
                    onChange={onSettingsChange}
                    disabled={model.isOptimizing}
                    onPick={() => navigation.change("goals")}
                />
                <OptimizerOverviewBar
                    mobile
                    slots={model.requestData.slots}
                    lockedSlots={model.lockedSlots}
                    lockedDrifs={model.lockedDrifs}
                    onBackToBuilder={onBackToBuilder}
                />
                <nav
                    className={`mobile-optimizer-sections optimizer-flow-shortcuts ${advisory ? "is-advisor" : ""}`}
                    aria-label={t("Sekcje optymalizatora")}
                >
                    {sections.map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            aria-current={navigation.section === key ? "page" : undefined}
                            onClick={() => navigation.change(key)}
                        >
                            <span aria-hidden="true" className="mobile-optimizer-step">
                                {key === "goals"
                                    ? "1"
                                    : key === "changes"
                                      ? "2"
                                      : key === "locks"
                                        ? "+"
                                        : "→"}
                            </span>
                            {t(label)}
                        </button>
                    ))}
                </nav>
                <DraftSaveWarning
                    failed={model.draftSave?.saveFailed}
                    message="Nie udało się automatycznie zapisać ustawień optymalizatora. Ponów zapis lub pobierz konfigurację do pliku."
                    onRetry={model.draftSave?.retrySave}
                    onDownload={model.configFiles.save}
                />
                <AppNotice
                    notice={
                        model.notice
                            ? {
                                  ...model.notice,
                                  message: model.labels.formatText(model.notice.message),
                              }
                            : model.notice
                    }
                    onDismiss={() => model.setNotice(null)}
                />
                {!showingResult && (
                    <div className="mobile-optimizer-configuration">
                        <OptimizerPhaseHeading
                            number="01"
                            title={workflow.goal}
                            description={workflow.description}
                            headingRef={goalsHeading}
                        />
                        {!advisory && !reorganize && (
                            <OptimizerSettingsPanel
                                settings={settings}
                                onChange={onSettingsChange}
                                section="choice"
                                disabled={model.isOptimizing}
                            />
                        )}
                        <section
                            className="mobile-optimizer-goals"
                            aria-label={t(advisory ? "Cel i ochrony" : "Konfiguracja celów")}
                        >
                            {advisory ? (
                                <AdvisorGoalsPanel
                                    section="goals"
                                    stats={model.stats || {}}
                                    gameRules={model.gameRules}
                                    settings={settings}
                                    onChange={onSettingsChange}
                                />
                            ) : reorganize ? (
                                <ReorganizationGoalsPanel
                                    settings={settings}
                                    onChange={onSettingsChange}
                                    disabled={model.isOptimizing}
                                    result={model.displayedStatus}
                                />
                            ) : simple ? (
                                <SimpleProfileGoalsPanel
                                    settings={settings}
                                    onChange={onSettingsChange}
                                />
                            ) : (
                                <>
                                    <button
                                        className="mobile-add-goal"
                                        ref={bonusOpener}
                                        type="button"
                                        onClick={() => navigation.change("goals", true)}
                                    >
                                        {t("＋ Dodaj cel")}
                                    </button>
                                    <OptimizerPriorityToolbar
                                        fileInputRef={model.configFiles.inputRef}
                                        priorityCount={model.prioritizedBonuses.length}
                                        sortDirection={model.prioritySortDirection}
                                        categorySorted={model.categorySorted}
                                        hiddenCategories={model.hiddenPriorityCategories}
                                        categoryCounts={model.priorityCategoryCounts}
                                        anyExpanded={model.expandedPriorities.size > 0}
                                        onLoad={model.configFiles.load}
                                        onSave={model.configFiles.save}
                                        onSort={model.sortByPriority}
                                        onSortCategories={model.toggleCategorySorting}
                                        onToggleCategory={model.togglePriorityCategory}
                                        onShowAllCategories={model.showAllPriorityCategories}
                                        onToggleExpanded={model.toggleAllExpanded}
                                        onClear={model.clearAll}
                                    />
                                    {!model.prioritizedBonuses.length && (
                                        <p className="mobile-muted">
                                            {t("Dodaj bonus, który chcesz poprawić.")}
                                        </p>
                                    )}
                                    <OptimizerPriorityList
                                        priorities={model.displayedPriorities}
                                        hiddenCount={
                                            model.prioritizedBonuses.length -
                                            model.displayedPriorities.length
                                        }
                                        expandedPriorities={model.expandedPriorities}
                                        currentDetails={reorganize ? [] : model.currentModDetails}
                                        maxCaps={model.gameRules.drifMaxCaps}
                                        onToggle={model.toggleExpanded}
                                        onRemove={model.removeBonus}
                                        onUpdate={model.updateBonus}
                                        configurationMode="ADVANCED"
                                    />
                                    <MobileOptimizerOptions
                                        settings={settings}
                                        onChange={onSettingsChange}
                                    />
                                </>
                            )}
                        </section>
                        <OptimizerPhaseHeading
                            number="02"
                            title="Ustawienia i ograniczenia"
                            description={workflow.options}
                        />
                        {advisory && (
                            <button
                                type="button"
                                className="optimizer-flow-disclosure"
                                aria-expanded={navigation.section === "changes"}
                                onClick={() =>
                                    navigation.change(
                                        navigation.section === "changes" ? "goals" : "changes"
                                    )
                                }
                            >
                                {t(
                                    navigation.section === "changes"
                                        ? "Zamknij ustawienia zmian"
                                        : "Ustaw dozwolone zmiany"
                                )}
                                <span aria-hidden="true">
                                    {navigation.section === "changes" ? "−" : "+"}
                                </span>
                            </button>
                        )}
                        {navigation.section === "changes" && advisory && (
                            <section
                                aria-label={t("Dozwolone zmiany")}
                                className="mobile-optimizer-inline-section"
                            >
                                <h3 ref={changesHeading} tabIndex={-1}>
                                    {t("Dozwolone zmiany")}
                                </h3>
                                <label className="mobile-field">
                                    {t("Profil buildu")}
                                    <select
                                        value={settings.advisorProfession || "AUTO"}
                                        onChange={(event) =>
                                            onSettingsChange({
                                                ...settings,
                                                advisorProfession: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="AUTO">{t("Automatyczny")}</option>
                                        <option value="MAGICAL">
                                            {t("Magiczny (Moc/Wiedza)")}
                                        </option>
                                        <option value="PHYSICAL">
                                            {t("Fizyczny (Siła/Zręczność)")}
                                        </option>
                                    </select>
                                </label>
                                <AdvisorGoalsPanel
                                    section="changes"
                                    stats={model.stats || {}}
                                    gameRules={model.gameRules}
                                    settings={settings}
                                    onChange={onSettingsChange}
                                />
                            </section>
                        )}
                        <button
                            type="button"
                            className="optimizer-flow-disclosure"
                            aria-expanded={navigation.section === "locks"}
                            onClick={() =>
                                navigation.change(
                                    navigation.section === "locks" ? "goals" : "locks"
                                )
                            }
                        >
                            {t(
                                navigation.section === "locks"
                                    ? "Zamknij blokady"
                                    : "Ustaw blokady buildu"
                            )}
                            <span aria-hidden="true">
                                {navigation.section === "locks" ? "−" : "+"}
                            </span>
                        </button>
                        {navigation.section === "locks" && (
                            <div className="mobile-optimizer-inline-section">
                                <h3 ref={locksHeading} tabIndex={-1}>
                                    {t("Ochrona buildu")}
                                </h3>
                                <OptimizerLocksColumn
                                    active
                                    slots={model.requestData.slots}
                                    items={model.data.items}
                                    drifs={model.data.drifs}
                                    lockedSlots={model.lockedSlots}
                                    lockedDrifs={model.lockedDrifs}
                                    onToggleSlot={model.toggleSlotLock}
                                    onToggleDrif={model.toggleDrifLock}
                                    mode={settings.mode}
                                    exclusions={
                                        advisory && (
                                            <AdvisorExclusions
                                                settings={settings}
                                                onChange={onSettingsChange}
                                                data={model.data}
                                                gameRules={model.gameRules}
                                            />
                                        )
                                    }
                                />
                            </div>
                        )}
                    </div>
                )}
                {showingResult && (
                    <section
                        className="mobile-optimizer-flow-result"
                        aria-label={t("Wynik i archiwum")}
                    >
                        <OptimizerPhaseHeading
                            number="04"
                            title="Wynik i archiwum"
                            description={workflow.result}
                            headingRef={resultHeading}
                        />
                        <button
                            type="button"
                            className="optimizer-flow-jump"
                            onClick={() => navigation.change("goals")}
                        >
                            ↑ {t("Wróć do ustawień zadania")}
                        </button>
                        <MobileOptimizerReport model={model} advisory={advisory} />
                    </section>
                )}
                <div
                    className={`mobile-optimizer-actions ${navigation.section === "result" ? "is-result" : ""}`}
                >
                    <p className="optimizer-flow-mobile-run-label">{t("Uruchom zadanie")}</p>
                    <p className="optimizer-action-hint" id={hintId}>
                        {t(
                            optimizerRunHint({
                                mode: settings.mode,
                                backpackOnly: !simple && settings.backpackOnly,
                                priorityCount:
                                    advisory || simple || reorganize
                                        ? 1
                                        : model.prioritizedBonuses.length,
                            })
                        )}
                    </p>
                    <button
                        type="button"
                        className="mobile-primary"
                        disabled={
                            model.isOptimizing ||
                            cooldownSeconds > 0 ||
                            (reorganize &&
                                (model.reorganizationCheck?.blocked ||
                                    model.reorganizationCheck?.alreadySatisfied)) ||
                            (reorganize &&
                                model.displayedStatus?.applied &&
                                model.displayedStatus.reorganizationOptions?.task !== "ARRANGE") ||
                            (!advisory &&
                                !reorganize &&
                                !simple &&
                                !model.prioritizedBonuses.length) ||
                            (advisory && !model.stats)
                        }
                        aria-describedby={cooldownSeconds > 0 ? cooldownId : hintId}
                        onClick={model.handleOptimizeClick}
                    >
                        {model.isOptimizing ? (
                            <>
                                {t("Analiza trwa (")}
                                <OptimizationElapsedTime
                                    startedAt={model.optimizationStartedAt}
                                    elapsedSeconds={model.optimizationElapsedSeconds}
                                />
                                {t(" ")}
                                {t("s)")}
                            </>
                        ) : advisory ? (
                            t("Analizuj build")
                        ) : (
                            t("Uruchom optymalizację")
                        )}
                    </button>
                    <CalculationCooldownNotice id={cooldownId} seconds={cooldownSeconds} />
                    {model.isOptimizing && advisory && (
                        <button type="button" onClick={model.handleCancel}>
                            {t("Zatrzymaj i pokaż znalezione plany")}
                        </button>
                    )}
                    {!model.isOptimizing &&
                        model.optimizationStatus &&
                        navigation.section !== "result" && (
                            <div role="status">
                                <span>{t("Obliczenia zakończone.")}</span>
                                <button type="button" onClick={() => navigation.change("result")}>
                                    {t("Pokaż wynik →")}
                                </button>
                            </div>
                        )}
                </div>
                {!advisory && !simple && navigation.picking && (
                    <MobileBonusPicker
                        openerRef={bonusOpener}
                        model={model}
                        onClose={navigation.closePicker}
                    />
                )}
            </main>
        </OptimizerLabelContext.Provider>
    );
}
