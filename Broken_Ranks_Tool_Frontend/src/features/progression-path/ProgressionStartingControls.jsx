import { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { stageFromPayload } from "./progressionProject";
import { parseBuildFile } from "../builds/buildFile";
import { createBuildPayload } from "../builds/buildPayload";

export default function ProgressionStartingControls({
    project,
    update,
    builds,
    data,
    createSnapshot,
}) {
    const { t } = useTranslation();
    const input = useRef(null);
    const revision = useRef(0);
    const [error, setError] = useState("");
    useEffect(() => {
        const current = revision;
        return () => {
            current.current++;
        };
    }, [data]);
    const capture = (payload, name) => {
        const startingPoint = stageFromPayload(payload, data, "start", name);
        update((previous) => ({ ...previous, startingPoint }));
    };
    return (
        <div className="progression-starting-controls">
            <h2>{t("Punkt startowy")}</h2>
            <p>{t("Wybierz posiadany build i plecak albo zacznij od poziomu 1.")}</p>
            <label>
                {t("Początek ścieżki")}
                <select
                    value={project.startingPoint ? "selected" : "none"}
                    onChange={(event) => {
                        revision.current++;
                        setError("");
                        try {
                            const source = event.target.value;
                            if (source === "none")
                                update((previous) => ({ ...previous, startingPoint: null }));
                            else if (source === "current")
                                capture(createSnapshot().payload, t("Aktualny build"));
                            else if (source === "file") input.current.click();
                            else {
                                const build = builds.find((entry) => entry.id === source);
                                if (!build) throw new Error("Nie znaleziono buildu początkowego.");
                                capture(build.payload, build.name);
                            }
                        } catch (failure) {
                            setError(failure.message);
                        }
                    }}
                >
                    <option value="none">{t("Od poziomu 1")}</option>
                    {project.startingPoint && (
                        <option value="selected" hidden>
                            {project.startingPoint.name} ·{" "}
                            {project.startingPoint.characterLevel ?? "?"}
                        </option>
                    )}
                    <option value="current" disabled={!createSnapshot}>
                        {t("Aktualny ekwipunek i plecak")}
                    </option>
                    {builds.map((build) => (
                        <option key={build.id} value={build.id}>
                            {build.name}
                        </option>
                    ))}
                    <option value="file">{t("Wczytaj z pliku…")}</option>
                </select>
            </label>
            {project.startingPoint && !project.startingPoint.payload.build.characterConfig && (
                <label>
                    {t("Poziom początkowy")}
                    <input
                        type="number"
                        min="1"
                        max={project.target?.characterLevel ?? 140}
                        step="1"
                        value={project.startingPoint.characterLevel ?? ""}
                        onChange={(event) => {
                            const value = event.target.valueAsNumber;
                            update((previous) => ({
                                ...previous,
                                startingPoint: {
                                    ...previous.startingPoint,
                                    characterLevel:
                                        Number.isInteger(value) &&
                                        value >= 1 &&
                                        value <= (previous.target?.characterLevel ?? 140)
                                            ? value
                                            : null,
                                },
                            }));
                        }}
                    />
                </label>
            )}
            <input
                ref={input}
                type="file"
                accept=".json,.txt"
                hidden
                onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    const version = ++revision.current;
                    try {
                        const parsed = await parseBuildFile(file, data);
                        if (version === revision.current)
                            capture(createBuildPayload(parsed), file.name);
                    } catch (failure) {
                        if (version === revision.current) setError(failure.message);
                    }
                }}
            />
            {error && <p role="alert">{t(error)}</p>}
        </div>
    );
}
