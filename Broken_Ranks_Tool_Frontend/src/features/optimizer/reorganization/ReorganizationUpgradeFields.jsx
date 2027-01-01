import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useOptimizerLabelContext } from "../optimizerLabelContext";
import { stoneModifierAttrs } from "../../../shared/ui/modifierPresentation";
import { upgradeSelection, LEVEL_LIMITS } from "./reorganizationConfiguration";

export default function ReorganizationUpgradeFields({
    rows,
    stones,
    drifs,
    completed,
    update,
    updateRow,
}) {
    const { t } = useTranslation();
    const { getDrifName } = useOptimizerLabelContext();
    return (
        <div className="reorganization-upgrades">
            {rows.map((row, index) => {
                const selection = upgradeSelection(row, stones, drifs);
                if (completed && !selection.target) {
                    selection.target = drifs.find(
                        (drif) => String(drif.id) === String(row.targetTemplateId)
                    );
                    if (selection.target) selection.targets.push(selection.target);
                }
                const otherKeys = new Set(
                    rows.filter((_, i) => i !== index).map((other) => other.source)
                );
                return (
                    <section
                        className="reorganization-stone"
                        key={index}
                        aria-label={t("Ulepszenie {0}", [index + 1])}
                    >
                        <div
                            className={`reorganization-stone-heading ${rows.length === 1 ? "sr-only" : ""}`}
                        >
                            <span>{t("Ulepszenie {0}", [index + 1])}</span>
                            {rows.length > 1 && (
                                <button
                                    type="button"
                                    className="reorganization-remove"
                                    aria-label={t("Usuń ulepszenie {0}", [index + 1])}
                                    onClick={() =>
                                        update({
                                            upgrades: rows.filter((_, i) => i !== index),
                                        })
                                    }
                                >
                                    ×
                                </button>
                            )}
                        </div>
                        <label>
                            {t("Kamień do ulepszenia")}
                            <select
                                value={selection.source?.key || ""}
                                {...stoneModifierAttrs(selection.source?.drif)}
                                onChange={(event) =>
                                    updateRow(index, {
                                        source: event.target.value,
                                        targetTemplateId: "",
                                        targetLevel: null,
                                    })
                                }
                            >
                                <option value="" disabled>
                                    {t("Wybierz drif")}
                                </option>
                                {stones
                                    .filter((stone) => stone.movable && !otherKeys.has(stone.key))
                                    .map((stone) => (
                                        <option
                                            key={stone.key}
                                            value={stone.key}
                                            {...stoneModifierAttrs(stone.drif)}
                                        >
                                            {t(
                                                `${getDrifName(stone.drif, stone.drif.name)} · ${stone.level} lvl · ${stone.slotLabel}, gniazdo ${stone.index + 1}`
                                            )}
                                        </option>
                                    ))}
                            </select>
                        </label>
                        <div className="reorganization-target-fields">
                            <label>
                                {t("Docelowy kamień")}
                                <select
                                    value={selection.target?.id || ""}
                                    {...stoneModifierAttrs(selection.target)}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            targetTemplateId: event.target.value,
                                            targetLevel: null,
                                        })
                                    }
                                >
                                    <option value="" disabled>
                                        {t("Wybierz rozmiar")}
                                    </option>
                                    {selection.targets.map((drif) => (
                                        <option
                                            key={drif.id}
                                            value={drif.id}
                                            {...stoneModifierAttrs(drif)}
                                        >
                                            {t(getDrifName(drif, drif.name))} ({drif.size})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                {t("Docelowy poziom")}
                                <input
                                    type="number"
                                    min={selection.source?.level || 1}
                                    max={LEVEL_LIMITS[selection.target?.size] || 21}
                                    value={selection.level ?? ""}
                                    disabled={row.maximizeLevel}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            targetLevel: event.target.value,
                                        })
                                    }
                                />
                            </label>
                        </div>
                        {rows.length === 1 && (
                            <label className="reorganization-checkbox">
                                <input
                                    type="checkbox"
                                    checked={row.maximizeLevel === true}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            maximizeLevel: event.target.checked,
                                            targetLevel: null,
                                        })
                                    }
                                />
                                {t("Szukaj najwyższego poziomu")}
                            </label>
                        )}
                    </section>
                );
            })}
            <button
                className="reorganization-add"
                type="button"
                disabled={
                    completed ||
                    rows.length >= stones.filter((stone) => stone.movable).length ||
                    rows.some((row) => row.maximizeLevel)
                }
                onClick={() => {
                    const used = new Set(
                        rows.map((row) => upgradeSelection(row, stones, drifs).source?.key)
                    );
                    const next = stones.find((stone) => stone.movable && !used.has(stone.key));
                    if (next)
                        update({
                            upgrades: [
                                ...rows.map((row) => ({
                                    ...row,
                                    source:
                                        upgradeSelection(row, stones, drifs).source?.key ||
                                        row.source,
                                })),
                                {
                                    source: next.key,
                                    targetTemplateId: "",
                                    targetLevel: null,
                                    maximizeLevel: false,
                                },
                            ],
                        });
                }}
            >
                {t("+ Dodaj ulepszenie")}
            </button>
        </div>
    );
}
