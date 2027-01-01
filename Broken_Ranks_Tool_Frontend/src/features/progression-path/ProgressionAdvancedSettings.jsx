import { useTranslation } from "../../shared/i18n/useTranslation";
import { RES_SLOTS } from "./progressionProject";
import ProgressionNumberInput from "./ProgressionNumberInput";
import ProgressionRequiredItems from "./ProgressionRequiredItems";

export default function ProgressionAdvancedSettings({
    project,
    update,
    data,
    hasAdvancedSettings,
}) {
    const { t } = useTranslation();
    return (
        <details className="progression-advanced">
            <summary>
                <span>{t("Dodatkowe ustawienia")}</span>
                <span className="progression-option-status">
                    {t(hasAdvancedSettings ? "Własne ustawienia" : "Domyślne ustawienia")}
                </span>
            </summary>
            <div className="progression-advanced-options">
                <label
                    className="progression-gap"
                    title={t(
                        "Dotyczy każdego slotu osobno. Przedmioty docelowe, epik i legenda pozostają w planie."
                    )}
                >
                    {t("Pomijaj zmianę ekwipunku co X poziom")}
                    <ProgressionNumberInput
                        min="0"
                        max="140"
                        value={project.minItemLevelGap}
                        onCommit={(minItemLevelGap) => update({ ...project, minItemLevelGap })}
                    />
                </label>

                <label
                    className="progression-checkbox progression-balance"
                    title={t(
                        "Wyrównuje postęp bonusów drifów względem ich wartości w docelowym buildzie."
                    )}
                >
                    <input
                        type="checkbox"
                        checked={project.balanceStats}
                        onChange={(event) =>
                            update({ ...project, balanceStats: event.target.checked })
                        }
                    />
                    {t("Równomierny rozwój statystyk")}
                </label>
                <fieldset className="progression-res">
                    <legend>{t("Blokada pod resy")}</legend>
                    {Object.entries(RES_SLOTS).map(([key, name]) => (
                        <label className="progression-checkbox" key={key}>
                            <input
                                type="checkbox"
                                checked={project.resSlots.includes(key)}
                                onChange={(event) =>
                                    update({
                                        ...project,
                                        resSlots: event.target.checked
                                            ? [...project.resSlots, key]
                                            : project.resSlots.filter((slot) => slot !== key),
                                    })
                                }
                            />
                            {t(name)}
                            {t(project.resSlots.includes(key) ? ": res" : "")}
                        </label>
                    ))}
                </fieldset>
            </div>
            <ProgressionRequiredItems project={project} update={update} data={data} />
        </details>
    );
}
