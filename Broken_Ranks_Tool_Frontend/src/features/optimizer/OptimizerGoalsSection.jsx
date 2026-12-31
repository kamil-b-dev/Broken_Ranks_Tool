import { modifierCategoryAttrs } from "../../shared/ui/modifierPresentation";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { numericStatValue } from "./optimizerDomain";
import { useOptimizerLabelContext } from "./optimizerLabelContext";

const evaluateGoal = (goal, current, activeVariant, maxCap, advisory) => {
    const variantChange = activeVariant?.statChanges?.find(
        (change) => change.statKey === goal.statKey
    );
    const calculatorValue =
        activeVariant?.calculationResult?.stats?.[goal.statKey] ??
        variantChange?.variantValue ??
        goal.calculatorValue;
    const displayedCount =
        activeVariant?.advisorCounts?.[goal.statKey] ?? current?.count ?? goal.placedCount;
    const quantitySatisfied =
        displayedCount >= goal.minimumCount && displayedCount <= goal.maximumCount;
    const targetValue = Math.abs(numericStatValue(goal.targetLabel));
    const calculatedValue = numericStatValue(calculatorValue);
    const negative =
        Number(maxCap) < 0 ||
        ["MANA_USAGE_REDUCTION", "STAMINA_USAGE_REDUCTION"].includes(goal.statKey);
    const effect = negative ? -calculatedValue : calculatedValue;
    const targetSatisfied =
        (!activeVariant || activeVariant.main) && goal.targetSatisfied != null
            ? goal.targetSatisfied
            : !goal.targetLabel || effect + (advisory ? 1e-8 : 0.5) >= targetValue;

    return {
        calculatorValue,
        displayedCount,
        quantitySatisfied,
        targetSatisfied,
        complete: calculatorValue != null && quantitySatisfied && targetSatisfied !== false,
        maximumLabel: goal.maximumCount >= 2147483647 ? "∞" : goal.maximumCount,
    };
};

const GoalCard = ({ goal, current, result }) => {
    const { t } = useTranslation();

    const { getName, getCategory } = useOptimizerLabelContext();

    return (
        <div
            role="row"
            className={`optimizer-goal-row ${result.complete ? "is-complete" : "is-partial"}`}
        >
            <div className="optimizer-goal-name" role="rowheader">
                <strong {...modifierCategoryAttrs(getCategory?.(goal.statKey), goal.statKey)}>
                    {t(getName(goal.statKey, goal.bonusName))}
                </strong>
                <small>
                    <span className="sr-only">{t("Priorytet ")}</span>
                    {t(goal.priority)}
                </small>
            </div>
            <div className="optimizer-goal-value" role="cell">
                <span>{t(result.calculatorValue ?? "-")}</span>
            </div>
            <div className="optimizer-goal-count" role="cell">
                <span>
                    {t(result.displayedCount)} / {t(goal.minimumCount)}–{t(result.maximumLabel)}
                </span>
            </div>
            <div
                className="optimizer-goal-target"
                role="cell"
                title={t(goal.targetLabel ? "Cel" : "Wynik")}
            >
                <span>{t(goal.targetLabel || result.calculatorValue || "-")}</span>
                <small title={t("Kara za powtórzenia")}>
                    {current?.penaltyPercent > 0
                        ? "−" + current.penaltyPercent.toFixed(0) + "%"
                        : t("Bez kary")}
                </small>
            </div>
            <span
                className="optimizer-goal-status"
                role="cell"
                title={t(result.complete ? "Osiągnięty" : "Częściowo")}
            >
                <i aria-hidden="true">{t(result.complete ? "✓" : "!")}</i>
                <span>{t(result.complete ? "Osiągnięty" : "Częściowo")}</span>
            </span>
        </div>
    );
};

/** Evaluates and presents how well the optimized build fulfills configured priorities. */
const OptimizerGoalsSection = ({
    goals,
    currentDetails,
    activeVariant,
    maxCaps,
    advisory = false,
}) => {
    const { t } = useTranslation();

    const { formatText } = useOptimizerLabelContext();
    const evaluated = (goals || []).map((goal) => {
        const current = currentDetails.find((detail) => detail.key === goal.statKey);
        return {
            goal,
            current,
            result: evaluateGoal(goal, current, activeVariant, maxCaps?.[goal.statKey], advisory),
        };
    });
    const achieved = evaluated.filter(({ result }) => result.complete).length;
    const missed =
        activeVariant && !activeVariant.main
            ? evaluated.flatMap(({ goal, result }) =>
                  goal.targetLabel && result.targetSatisfied === false
                      ? [
                            `${goal.bonusName}: ${result.calculatorValue ?? "—"} (cel ${goal.targetLabel})`,
                        ]
                      : []
              )
            : [];
    return (
        <section className="optimizer-report-section optimizer-goals-section">
            <div className="optimizer-goals-heading">
                <h5>{t("Realizacja celów")}</h5>
                {evaluated.length > 0 && (
                    <span
                        className={`optimizer-goal-tally ${achieved === evaluated.length ? "is-complete" : "is-partial"}`}
                    >
                        {t("Osiągnięte cele: {0}/{1}", [achieved, evaluated.length])}
                    </span>
                )}
            </div>
            {missed.length > 0 && (
                <div className="is-warning">
                    <p className="optimizer-status-message" role="status">
                        {t("Wybrany wariant nie osiąga celu: ")}
                        {t(formatText(missed.join("; ")))}.
                    </p>
                </div>
            )}
            {evaluated.length > 0 && (
                <div
                    className="optimizer-goals-list"
                    role="table"
                    aria-label={t("Realizacja celów")}
                >
                    <div className="optimizer-goals-table-head" role="row">
                        <span className="optimizer-goals-head-name" role="columnheader">
                            {t("Mod")} / {t("Priorytet")}
                        </span>
                        <span className="optimizer-goals-head-value" role="columnheader">
                            {t("Wynik")}
                        </span>
                        <span className="optimizer-goals-head-count" role="columnheader">
                            {t("Liczba drifów")}
                        </span>
                        <span className="optimizer-goals-head-target" role="columnheader">
                            {t("Cel")} / {t("Kara")}
                        </span>
                        <span
                            className="optimizer-goals-head-status"
                            role="columnheader"
                            aria-label={t("Status")}
                        >
                            <span className="sr-only">{t("Status")}</span>
                        </span>
                    </div>
                    {evaluated.map(({ goal, current, result }) => (
                        <GoalCard
                            key={goal.statKey}
                            goal={goal}
                            current={current}
                            result={result}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default OptimizerGoalsSection;
