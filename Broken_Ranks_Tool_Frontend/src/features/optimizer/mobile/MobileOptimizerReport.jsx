import ReorganizationReport from "../reorganization/ReorganizationReport.jsx";
import ReorganizationUndo from "../reorganization/ReorganizationUndo.jsx";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import OptimizerStatusSection from "../OptimizerStatusSection";
import OptimizerGoalsSection from "../OptimizerGoalsSection";
import OptimizerVariantsSection from "../OptimizerVariantsSection";
import OptimizerChangesSection from "../OptimizerChangesSection";
import OptimizerItemsByBonusSection from "../OptimizerItemsByBonusSection";
import OptimizerReportViews from "../OptimizerReportViews";
import AnalysisArchive from "../archive/AnalysisArchive";

export default function MobileOptimizerReport({ model, advisory }) {
    const { t } = useTranslation();

    const status = model.displayedStatus ?? model.optimizationStatus;
    const variantPreview = (
        <OptimizerChangesSection
            variant={model.displayedVariant}
            maxCaps={model.gameRules.drifMaxCaps}
            translations={model.gameRules.bonusTranslations}
            advisory={advisory}
        />
    );
    const goalReview = status && (
        <OptimizerGoalsSection
            goals={status.goalResults}
            currentDetails={model.reportModDetails}
            activeVariant={model.displayedVariant}
            maxCaps={model.gameRules.drifMaxCaps}
            advisory={advisory}
        />
    );
    const undoControl = (
        <ReorganizationUndo
            available={model.canUndoReorganization}
            warning={model.reorganizationUndoWarning}
            disabled={model.isOptimizing}
            onUndo={model.handleUndoReorganization}
        />
    );
    return (
        <section
            className="mobile-optimizer-report"
            aria-label={t(advisory ? "Porady Doradcy" : "Wynik optymalizacji")}
        >
            <OptimizerReportViews
                reportVersion={model.optimizationStatus}
                archive={
                    <AnalysisArchive
                        document={model.analysisDocument}
                        busy={model.isOptimizing}
                        data={model.data}
                        gameRules={model.gameRules}
                    />
                }
            >
                {!status?.reorganizationReport && undoControl}
                {!status && !model.isOptimizing && (
                    <p className="mobile-muted">{t("Brak wyniku")}</p>
                )}
                <OptimizerStatusSection
                    isOptimizing={model.isOptimizing}
                    elapsedSeconds={model.optimizationElapsedSeconds}
                    startedAt={model.optimizationStartedAt}
                    status={status}
                    lastDurationSeconds={model.lastOptimizationDurationSeconds}
                />
                {status && (
                    <>
                        {status.mode !== "REORGANIZE" && !status.reorganizationOptions && (
                            <>
                                {!advisory && goalReview}
                                <fieldset
                                    disabled={model.isOptimizing}
                                    aria-label={t("Wybór wariantu")}
                                >
                                    <OptimizerVariantsSection
                                        variants={status.nextVariants}
                                        activeIndex={model.activeVariantIndex}
                                        onSelect={(_variant, index) =>
                                            model.setActiveVariantIndex(index)
                                        }
                                        onApply={(variant, index) => {
                                            model.setNotice(null);
                                            model.handleApplyVariant(variant, index);
                                        }}
                                        advisory={advisory}
                                        preview={variantPreview}
                                        review={advisory ? goalReview : undefined}
                                    />
                                </fieldset>
                                {!status.nextVariants?.length && variantPreview}
                            </>
                        )}
                        <ReorganizationReport
                            report={status.reorganizationReport}
                            task={status.reorganizationOptions?.task}
                            undo={undoControl}
                            statChanges={status.reorganizationStatChanges}
                            translations={model.gameRules.bonusTranslations}
                        />
                        {Object.keys(status.itemsByDrifBonus || {}).length > 0 && (
                            <details className="mobile-card">
                                <summary>{t("Rozmieszczenie drifów")}</summary>
                                <OptimizerItemsByBonusSection
                                    itemsByBonus={status.itemsByDrifBonus}
                                />
                            </details>
                        )}
                    </>
                )}
            </OptimizerReportViews>
        </section>
    );
}
