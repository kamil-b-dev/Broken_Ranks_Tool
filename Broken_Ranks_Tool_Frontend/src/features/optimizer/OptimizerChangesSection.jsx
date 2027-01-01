import { modifierCategoryAttrs } from "../../shared/ui/modifierPresentation";
import { useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { SLOTS } from "../../shared/domain/equipment/equipmentSlots";
import { numericStatValue } from "./optimizerDomain";
import { useOptimizerLabelContext } from "./optimizerLabelContext";

const getSlot = (slotKey) => SLOTS.find((slot) => slot.key === slotKey);

const formatPlacement = (modifier, level, t) =>
    modifier ? `${t(modifier)}${level ? ` ${level}` : ""}` : t("Puste miejsce");

/** Summarizes the most important placement and calculator changes for a selected variant. */
const OptimizerChangesSection = ({
    variant,
    maxCaps = {},
    translations = {},
    advisory = false,
}) => {
    const { t } = useTranslation();
    const [fullComparison, setFullComparison] = useState(false);

    const { getName, formatText, formatDrifLabel, getCategory } = useOptimizerLabelContext();
    const displayedStatChanges = advisory
        ? (variant?.statChanges || []).filter(
              (change) =>
                  numericStatValue(change.finalValue) !== numericStatValue(change.variantValue)
          )
        : variant?.statChanges || [];
    const placementChanges = variant?.changes || [];
    const hasMore =
        ((!advisory || !variant?.advisorActions?.length) && placementChanges.length > 4) ||
        (!advisory && displayedStatChanges.length > 4);
    const statChangeList = displayedStatChanges.length > 0 && (
        <div className="optimizer-stat-change-list" aria-label={t("Zmiany statystyk")}>
            <p className="optimizer-comparison-key">{t("Wartość bazowa → wybrany wariant")}</p>
            {(advisory || fullComparison
                ? displayedStatChanges
                : displayedStatChanges.slice(0, 4)
            ).map((change) => {
                const before = numericStatValue(change.finalValue);
                const after = numericStatValue(change.variantValue);
                const improves =
                    Number(maxCaps?.[change.statKey]) < 0 ? after < before : after > before;
                return (
                    <span key={change.statKey} className={improves ? "is-positive" : "is-negative"}>
                        <span
                            {...modifierCategoryAttrs(
                                getCategory?.(change.statKey),
                                change.statKey
                            )}
                        >
                            {t(
                                getName(
                                    change.statKey,
                                    translations?.[change.statKey] || change.statKey
                                )
                            )}
                            :{" "}
                        </span>
                        <strong>
                            {t(change.finalValue)} → {t(change.variantValue)}
                        </strong>
                    </span>
                );
            })}
        </div>
    );
    if (
        !variant?.changes?.length &&
        !variant?.advisorActions?.length &&
        !displayedStatChanges.length
    )
        return null;
    return (
        <div
            className={`optimizer-report-section optimizer-changes-section ${advisory ? "is-advisor" : ""}`}
        >
            <h5>
                {t(
                    advisory
                        ? variant?.advisorActions?.length || placementChanges.length
                            ? "Plan zmian"
                            : "Zmiany statystyk"
                        : "Najważniejsze zmiany"
                )}
            </h5>
            {variant?.changes?.length > 0 ||
            variant?.advisorActions?.length > 0 ||
            displayedStatChanges.length > 0 ? (
                <>
                    {advisory && variant.advisorActions?.length > 0 && (
                        <ol className="advisor-action-list" aria-label={t("Plan zmian")}>
                            {variant.advisorActions.map((action, index) => (
                                <li key={index}>{t(formatText(action))}</li>
                            ))}
                        </ol>
                    )}
                    {variant.changes?.length > 0 &&
                        (!advisory || !variant.advisorActions?.length) && (
                            <div className="optimizer-change-list">
                                {(fullComparison
                                    ? placementChanges
                                    : placementChanges.slice(0, 4)
                                ).map((change, index) => {
                                    const slot = getSlot(change.slotKey);
                                    return (
                                        <div
                                            key={`${change.slotKey}-${index}`}
                                            className="optimizer-change-row"
                                        >
                                            <span
                                                className={`equipment-slot-icon equipment-slot-icon-${change.slotKey}`}
                                                aria-hidden="true"
                                            />
                                            <span className="optimizer-change-item">
                                                <strong>{t(slot?.label || change.slotKey)}</strong>
                                                <small>{t(change.itemName)}</small>
                                                {advisory && (
                                                    <small>
                                                        {t(
                                                            change.fromModifier
                                                                ? "Zamiana drifa"
                                                                : "Nowy drif"
                                                        )}
                                                    </small>
                                                )}
                                            </span>
                                            <span className="optimizer-change-placement">
                                                <span
                                                    {...modifierCategoryAttrs(
                                                        getCategory?.(change.fromModifier)
                                                    )}
                                                >
                                                    {t(
                                                        formatPlacement(
                                                            formatDrifLabel(
                                                                formatText(change.fromModifier)
                                                            ),
                                                            change.fromLevel,
                                                            t
                                                        )
                                                    )}
                                                </span>
                                                <i aria-hidden="true">→</i>
                                                <strong
                                                    {...modifierCategoryAttrs(
                                                        getCategory?.(change.toModifier)
                                                    )}
                                                >
                                                    {t(
                                                        formatPlacement(
                                                            formatDrifLabel(
                                                                formatText(change.toModifier)
                                                            ),
                                                            change.toLevel,
                                                            t
                                                        )
                                                    )}
                                                </strong>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    {advisory &&
                        displayedStatChanges.length > 0 &&
                        (variant?.advisorActions?.length || placementChanges.length) > 0 && (
                            <h6 className="advisor-comparison-heading">{t("Zmiany statystyk")}</h6>
                        )}
                    {statChangeList}
                    {hasMore && (
                        <button
                            type="button"
                            className="optimizer-comparison-more"
                            aria-expanded={fullComparison}
                            onClick={() => setFullComparison(!fullComparison)}
                        >
                            {t(fullComparison ? "Pokaż skrót zmian" : "Pokaż wszystkie zmiany")}
                        </button>
                    )}
                </>
            ) : null}
        </div>
    );
};

export default OptimizerChangesSection;
