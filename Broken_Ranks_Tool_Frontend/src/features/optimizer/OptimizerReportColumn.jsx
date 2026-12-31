import ReorganizationReport from "./reorganization/ReorganizationReport.jsx";
import ReorganizationUndo from "./reorganization/ReorganizationUndo.jsx";
import { useTranslation } from "../../shared/i18n/useTranslation";
import OptimizerChangesSection from "./OptimizerChangesSection";
import OptimizerGoalsSection from "./OptimizerGoalsSection";
import OptimizerItemsByBonusSection from "./OptimizerItemsByBonusSection";
import OptimizerStatusSection from "./OptimizerStatusSection";
import OptimizerVariantsSection from "./OptimizerVariantsSection";
import OptimizerReportViews from "./OptimizerReportViews";

/** Progress, verified variants, and the detailed optimization report. */
const OptimizerReportColumn = ({
    active,
    archive,
    embedded = false,
    advisory,
    isOptimizing,
    elapsedSeconds,
    startedAt,
    status,
    reportVersion,
    lastDurationSeconds,
    currentDetails,
    displayedVariant,
    maxCaps,
    translations,
    activeVariantIndex,
    onSelectVariant,
    onApplyVariant,
    canUndoReorganization,
    reorganizationUndoWarning,
    onUndoReorganization,
}) => {
    const { t } = useTranslation();
    const variantPreview = (
        <OptimizerChangesSection
            variant={displayedVariant}
            maxCaps={maxCaps}
            translations={translations}
            advisory={advisory}
        />
    );
    const goalReview = status && (
        <OptimizerGoalsSection
            goals={status.goalResults}
            currentDetails={currentDetails}
            activeVariant={displayedVariant}
            maxCaps={maxCaps}
            advisory={advisory}
        />
    );
    const undoControl = (
        <ReorganizationUndo
            available={canUndoReorganization}
            warning={reorganizationUndoWarning}
            disabled={isOptimizing}
            onUndo={onUndoReorganization}
        />
    );
    const report = (
        <div className="optimizer-report-scroll custom-scrollbar">
            {!status?.reorganizationReport && undoControl}
            {!isOptimizing && !status && (
                <div className="optimizer-empty-result">
                    <p>{t("Brak wyniku")}</p>
                </div>
            )}
            {(isOptimizing || status) && (
                <>
                    <OptimizerStatusSection
                        isOptimizing={isOptimizing}
                        elapsedSeconds={elapsedSeconds}
                        startedAt={startedAt}
                        status={status}
                        lastDurationSeconds={lastDurationSeconds}
                    />
                    {status && (
                        <>
                            {status.mode !== "REORGANIZE" && !status.reorganizationOptions && (
                                <>
                                    {!advisory && goalReview}
                                    <OptimizerVariantsSection
                                        variants={status.nextVariants}
                                        activeIndex={activeVariantIndex}
                                        onSelect={onSelectVariant}
                                        onApply={onApplyVariant}
                                        advisory={advisory}
                                        preview={variantPreview}
                                        review={advisory ? goalReview : undefined}
                                        applyDisabled={isOptimizing}
                                    />
                                    {!status.nextVariants?.length && variantPreview}
                                </>
                            )}
                            <ReorganizationReport
                                report={status.reorganizationReport}
                                task={status.reorganizationOptions?.task}
                                undo={undoControl}
                                statChanges={status.reorganizationStatChanges}
                                translations={translations}
                            />
                            {Object.keys(status.itemsByDrifBonus || {}).length > 0 && (
                                <details className="optimizer-full-report">
                                    <summary>{t("Pokaż pełny raport")}</summary>
                                    <OptimizerItemsByBonusSection
                                        itemsByBonus={status.itemsByDrifBonus}
                                    />
                                </details>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );

    if (embedded) return report;

    return (
        <aside
            className={`optimizer-workspace-column optimizer-info-column ${active ? "flex" : "hidden"} flex-col lg:flex`}
            aria-label={t(advisory ? "Rekomendacje doradcy" : "Raport optymalizacji")}
        >
            <OptimizerReportViews archive={archive} reportVersion={reportVersion}>
                {report}
            </OptimizerReportViews>
        </aside>
    );
};

export default OptimizerReportColumn;
