import { useTranslation } from "../../../shared/i18n/useTranslation";
import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import { useOptimizerLabelContext } from "../optimizerLabelContext";
import { reorganizationProtection } from "./reorganizationPreflight";
import { formatPotentialValue } from "../optimizerDomain";

export default function ReorganizationConstraintFields({
    options,
    stones,
    stats,
    gameRules,
    update,
}) {
    const { t, locale } = useTranslation();
    const { getName } = useOptimizerLabelContext();
    const name = (key) => getName(key, gameRules?.bonusTranslations?.[key] || key);
    const updateProtection = (key, patch) =>
        update({
            protectedModifiers: {
                ...options.protectedModifiers,
                [key]: { enabled: true, loss: 0, ...options.protectedModifiers[key], ...patch },
            },
        });
    return (
        <>
            <label
                className="reorganization-move-limit"
                title={t(
                    "Zamiana dwóch kamieni liczy się jako 2 przełożenia; wstawienie lub odłożenie kamienia jako 1."
                )}
            >
                {t("Maksymalna liczba przełożeń")}
                <input
                    type="number"
                    min="1"
                    max="50"
                    step="1"
                    value={options.maxMoves}
                    onChange={(event) => update({ maxMoves: event.target.value })}
                />
            </label>
            <label className="reorganization-checkbox">
                <input
                    type="checkbox"
                    checked={options.allowUnequip}
                    onChange={(event) => update({ allowUnequip: event.target.checked })}
                />
                {t("Pozwól odkładać założone drify do plecaka")}
            </label>
            <table className="reorganization-protections">
                <thead>
                    <tr>
                        <th scope="col">{t("Chroń mod")}</th>
                        <th scope="col">{t("Dopuszczalny spadek (p.p.)")}</th>
                    </tr>
                </thead>
                <tbody>
                    {[...new Set(stones.map((stone) => stone.drif.bonusType))].map((key) => {
                        const rule = options.protectedModifiers[key] || {
                            enabled: true,
                            loss: 0,
                        };
                        return (
                            <tr key={key}>
                                <th scope="row">
                                    <label className="reorganization-checkbox">
                                        <input
                                            type="checkbox"
                                            checked={rule.enabled !== false}
                                            onChange={(event) =>
                                                updateProtection(key, {
                                                    enabled: event.target.checked,
                                                })
                                            }
                                        />
                                        <span
                                            {...modifierCategoryAttrs(
                                                undefined,
                                                key,
                                                gameRules?.drifBonusCategories
                                            )}
                                        >
                                            {t(name(key))}
                                        </span>
                                    </label>
                                    {stats &&
                                        (() => {
                                            const protection = reorganizationProtection(
                                                key,
                                                stats[key] ?? 0,
                                                gameRules?.drifMaxCaps?.[key],
                                                rule.loss
                                            );
                                            return (
                                                protection && (
                                                    <small className="reorganization-protection-values">
                                                        {t("Obecnie: {0}", [
                                                            formatPotentialValue(
                                                                protection.value,
                                                                locale
                                                            ),
                                                        ])}
                                                        {protection.cap != null && (
                                                            <>
                                                                {" "}
                                                                ·{" "}
                                                                {t("Cap: {0}", [
                                                                    formatPotentialValue(
                                                                        protection.cap,
                                                                        locale
                                                                    ),
                                                                ])}
                                                            </>
                                                        )}
                                                        {rule.enabled !== false && (
                                                            <>
                                                                {" "}
                                                                ·{" "}
                                                                {t("Minimum: {0}", [
                                                                    protection.minimum == null
                                                                        ? "—"
                                                                        : formatPotentialValue(
                                                                              protection.minimum,
                                                                              locale
                                                                          ),
                                                                ])}
                                                            </>
                                                        )}
                                                    </small>
                                                )
                                            );
                                        })()}
                                </th>
                                <td>
                                    <input
                                        aria-label={t("Dopuszczalny spadek dla: {0}", [
                                            t(name(key)),
                                        ])}
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={rule.loss}
                                        disabled={rule.enabled === false}
                                        onChange={(event) =>
                                            updateProtection(key, { loss: event.target.value })
                                        }
                                    />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </>
    );
}
