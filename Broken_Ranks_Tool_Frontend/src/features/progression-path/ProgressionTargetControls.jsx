import { useTranslation } from "../../shared/i18n/useTranslation";
import {
    calculateCharacterStats,
    trimSpentPoints,
    totalPointsForLevel,
} from "../builder/character/characterDevelopmentDomain";
import { clone, PROFESSIONS } from "./progressionProject";
import ProgressionNumberInput from "./ProgressionNumberInput";

export default function ProgressionTargetControls({
    project,
    update,
    builds,
    selectSource,
    fileInput,
    loadBuildFile,
}) {
    const { t } = useTranslation();
    return (
        <section className="progression-source">
            <h2>{t("Cel rozwoju")}</h2>
            <label>
                {t("Docelowy build")}
                <select
                    value={project.target ? "target" : ""}
                    onChange={(event) => selectSource(event.target.value)}
                >
                    <option value="" disabled>
                        {t("Wybierz źródło")}
                    </option>
                    {project.target && (
                        <option value="target" hidden>
                            {project.target.nameSource === "CURRENT_BUILD"
                                ? t("Aktualny build")
                                : project.target.name}
                        </option>
                    )}
                    <option value="current">{t("Aktualny kreator")}</option>
                    {builds.length > 0 && (
                        <optgroup label={t("Zapisane buildy")}>
                            {builds.map((build) => (
                                <option key={build.id} value={`build:${build.id}`}>
                                    {build.name}
                                </option>
                            ))}
                        </optgroup>
                    )}
                    <option value="file">{t("Wczytaj z pliku…")}</option>
                </select>
            </label>
            <input
                ref={fileInput}
                hidden
                type="file"
                accept=".json,.txt"
                onChange={loadBuildFile}
            />
            <div className="progression-target-fields">
                <label>
                    {t("Profesja")}
                    <select
                        value={project.characterClass}
                        onChange={(event) =>
                            update({ ...project, characterClass: event.target.value })
                        }
                    >
                        {Object.entries(PROFESSIONS).map(([key, name]) => (
                            <option key={key} value={key}>
                                {t(name)}
                            </option>
                        ))}
                    </select>
                </label>
                {project.target && (
                    <label>
                        {t("Poziom celu")}
                        <ProgressionNumberInput
                            min="1"
                            max="140"
                            value={project.target.characterLevel}
                            onCommit={(level) =>
                                update((previous) => {
                                    const target = clone(previous.target);
                                    target.characterLevel = level;
                                    const config = target.payload.build.characterConfig;
                                    if (config) {
                                        config.level = level;
                                        config.spentPoints = trimSpentPoints(
                                            config.spentPoints,
                                            totalPointsForLevel(level)
                                        );
                                        target.payload.build.requestData.characterStats =
                                            calculateCharacterStats(config.spentPoints);
                                    }
                                    return { ...previous, target };
                                })
                            }
                        />
                    </label>
                )}
            </div>
        </section>
    );
}
