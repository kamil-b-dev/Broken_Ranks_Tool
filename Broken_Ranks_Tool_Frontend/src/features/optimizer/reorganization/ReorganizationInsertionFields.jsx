import { useTranslation } from "../../../shared/i18n/useTranslation";
import { stoneModifierAttrs } from "../../../shared/ui/modifierPresentation";

export default function ReorganizationInsertionFields({
    inserts,
    loose,
    drifs,
    itemChoices,
    options,
    completed,
    update,
    updateInsertion,
}) {
    const { t } = useTranslation();
    return (
        <div className="reorganization-upgrades">
            {inserts.map((row, index) => (
                <section
                    key={index}
                    className="reorganization-stone"
                    aria-label={t("Wstawienie {0}", [index + 1])}
                >
                    <div
                        className={`reorganization-stone-heading ${inserts.length === 1 ? "sr-only" : ""}`}
                    >
                        <span>{t("Wstawienie {0}", [index + 1])}</span>
                        {inserts.length > 1 && (
                            <button
                                type="button"
                                className="reorganization-remove"
                                aria-label={t("Usuń wstawienie {0}", [index + 1])}
                                onClick={() =>
                                    update({
                                        insertions: inserts.filter((_, i) => i !== index),
                                    })
                                }
                            >
                                ×
                            </button>
                        )}
                    </div>
                    <label>
                        {t("Drif z plecaka")}
                        <select
                            value={row.entryId}
                            {...stoneModifierAttrs(
                                drifs.find(
                                    (drif) =>
                                        String(drif.id) ===
                                        String(
                                            loose.find((entry) => entry.id === row.entryId)
                                                ?.templateId
                                        )
                                )
                            )}
                            onChange={(event) =>
                                inserts.length === 1 && !options.insertions.length
                                    ? update({ insertEntryId: event.target.value })
                                    : updateInsertion(index, {
                                          entryId: event.target.value,
                                      })
                            }
                        >
                            <option value="" disabled>
                                {t("Wybierz drif")}
                            </option>
                            {loose
                                .filter(
                                    (entry) =>
                                        !inserts.some(
                                            (other, i) => i !== index && other.entryId === entry.id
                                        )
                                )
                                .map((entry) => {
                                    const drif = drifs.find(
                                        (drif) => String(drif.id) === String(entry.templateId)
                                    );
                                    return (
                                        <option
                                            key={entry.id}
                                            value={entry.id}
                                            {...stoneModifierAttrs(drif)}
                                        >
                                            {drif?.name || entry.templateId} · {entry.level} lvl · #
                                            {loose.indexOf(entry) + 1}
                                        </option>
                                    );
                                })}
                        </select>
                        {!loose.length && (
                            <span className="reorganization-empty">
                                {t("Brak osobnych drifów w plecaku.")}
                            </span>
                        )}
                    </label>
                    <label>
                        {t("Przedmiot docelowy")}
                        <select
                            value={row.targetSlotKey}
                            onChange={(event) =>
                                updateInsertion(index, {
                                    targetSlotKey: event.target.value,
                                })
                            }
                        >
                            <option value="">{t("Dowolny pasujący przedmiot")}</option>
                            {itemChoices.map((item) => (
                                <option key={item.slotKey} value={item.slotKey}>
                                    {t(item.label)} · {item.item.name}
                                </option>
                            ))}
                        </select>
                    </label>
                </section>
            ))}
            <button
                type="button"
                className="reorganization-add"
                disabled={completed || inserts.length >= Math.min(36, loose.length)}
                onClick={() =>
                    update({
                        insertions: [
                            ...inserts,
                            {
                                entryId:
                                    loose.find(
                                        (entry) => !inserts.some((row) => row.entryId === entry.id)
                                    )?.id || "",
                                targetSlotKey: "",
                            },
                        ],
                    })
                }
            >
                {t("+ Dodaj wstawienie")}
            </button>
        </div>
    );
}
