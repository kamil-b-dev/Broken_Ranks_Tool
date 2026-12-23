import { useTranslation } from "../../shared/i18n/useTranslation";
import { useId } from "react";
import { optimizerRunHint } from "./optimizerModeCopy";
import { useCalculationCooldown } from "../../shared/api/useCalculationCooldown";
import CalculationCooldownNotice from "../../shared/ui/CalculationCooldownNotice";
/** Presents optimizer progress and the primary run action. */
import OptimizationElapsedTime from "./OptimizationElapsedTime";
const OptimizerRunAction = ({
    priorityCount,
    isOptimizing,
    elapsedSeconds,
    startedAt,
    lastDurationSeconds,
    hasResult,
    onRun,
    onCancel,
    mode,
    simple,
    backpackOnly = false,
    disabled = false,
}) => {
    const { t } = useTranslation();
    const cooldownSeconds = useCalculationCooldown();
    const cooldownId = useId();
    const hintId = useId();
    return (
        <div className="optimizer-run-panel">
            <div className="optimizer-run-inner">
                <div className="optimizer-run-meta">
                    {mode !== "REORGANIZE" && (
                        <span>
                            <strong className="text-stone-300">{t(priorityCount)}</strong>
                            {t(" ")}
                            {t(
                                mode === "REORGANIZE"
                                    ? "zadanie"
                                    : simple
                                      ? "obszarów"
                                      : "priorytetów"
                            )}
                        </span>
                    )}
                    {lastDurationSeconds !== null && (
                        <span>
                            {t("Ostatnio:")}
                            {t(" ")}
                            <strong className="text-stone-300">
                                {t(lastDurationSeconds)}
                                {t(" s")}
                            </strong>
                        </span>
                    )}
                </div>
                <button
                    onClick={onRun}
                    disabled={
                        disabled || priorityCount === 0 || isOptimizing || cooldownSeconds > 0
                    }
                    aria-describedby={cooldownSeconds > 0 ? cooldownId : hintId}
                    className="optimizer-run-action"
                >
                    {isOptimizing ? (
                        <>
                            <svg
                                className="animate-spin h-5 w-5 text-purple-400 optimizer-accent-text"
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                            >
                                <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                />
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                />
                            </svg>
                            {t("KALKULACJA W TLE...")}
                            <span className="text-purple-300 optimizer-accent-text tabular-nums">
                                (
                                <OptimizationElapsedTime
                                    startedAt={startedAt}
                                    elapsedSeconds={elapsedSeconds}
                                />
                                {t(" ")}
                                {t("s)")}
                            </span>
                        </>
                    ) : hasResult ? (
                        mode === "ADVISOR" ? (
                            t("ANALIZUJ PONOWNIE")
                        ) : (
                            t("OPTYMALIZUJ PONOWNIE")
                        )
                    ) : mode === "ADVISOR" ? (
                        t("ANALIZUJ BUILD")
                    ) : (
                        t("URUCHOM OPTYMALIZACJĘ")
                    )}
                </button>
                {isOptimizing && mode === "ADVISOR" && onCancel && (
                    <button type="button" className="optimizer-apply-variant" onClick={onCancel}>
                        {t("Zatrzymaj i pokaż znalezione plany")}
                    </button>
                )}
            </div>
            <p className="optimizer-action-hint" id={hintId}>
                {t(optimizerRunHint({ mode, backpackOnly, priorityCount }))}
            </p>
            <CalculationCooldownNotice id={cooldownId} seconds={cooldownSeconds} />
        </div>
    );
};

export default OptimizerRunAction;
