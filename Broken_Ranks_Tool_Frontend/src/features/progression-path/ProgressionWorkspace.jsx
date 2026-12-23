import { useTranslation } from "../../shared/i18n/useTranslation";
import HelpButton from "../help/HelpButton";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { postCalculation } from "../../shared/api/calculationCooldown";
import { useCalculationCooldown } from "../../shared/api/useCalculationCooldown";
import CalculationCooldownNotice from "../../shared/ui/CalculationCooldownNotice";
import { useProfession } from "../../shared/state/ProfessionContext";
import { parseBuildFile } from "../builds/buildFile";
import { createBuildPayload } from "../builds/buildPayload";
import {
    calculateCharacterStats,
    trimSpentPoints,
    totalPointsForLevel,
} from "../builder/character/characterDevelopmentDomain";
import {
    clone,
    PROFESSIONS,
    RES_SLOTS,
    readProjectDraft,
    stageFromPayload,
    planningRequest,
} from "./progressionProject";
import {
    downloadProjectBackup,
    matchingCheckpoint,
    parseProjectBackup,
    persistImportedProgress,
} from "./progressionProjectBackup";
import ProgressionNumberInput from "./ProgressionNumberInput";
import ProgressionResult from "./ProgressionResult";
import ProgressionStartingControls from "./ProgressionStartingControls";
import ProgressionRequiredItems from "./ProgressionRequiredItems";
import useProgressionProjectStorage from "./useProgressionProjectStorage";
import {
    progressionInputKey,
    progressionPlanKey,
    readProgressionProgress,
    restoreProgressionProgress,
    writeProgressionProgress,
} from "./progressionProgress";
import "../../shared/styles/workbench.css";
import "./progression-path.css";

export default function ProgressionWorkspace({
    builds = [],
    data: templates,
    gameRules,
    createSnapshot,
    mobile = false,
}) {
    const { t } = useTranslation();
    const cooldownSeconds = useCalculationCooldown();
    const cooldownId = useId();
    const targetHintId = useId();
    const sharedProfession = useProfession();

    const data = useMemo(
        () => ({ ...templates, gameRules: gameRules ?? templates.gameRules ?? {} }),
        [templates, gameRules]
    );
    const [initial] = useState(() => readProjectDraft(data));
    const [storedProject, setProject] = useState(initial.project);
    const profession = sharedProfession?.resolvedProfession;
    const project = useMemo(
        () =>
            profession && storedProject.characterClass !== profession
                ? { ...storedProject, characterClass: profession }
                : storedProject,
        [storedProject, profession]
    );
    const [initialProgress] = useState(readProgressionProgress);
    const hasAdvancedSettings = Boolean(
        project.minItemLevelGap ||
        project.balanceStats ||
        project.resSlots.length ||
        project.requiredItems?.length
    );
    const inputKey = useMemo(() => progressionInputKey(project), [project]);
    const [progressError, setProgressError] = useState(null);
    const pendingProgress = useRef(null);
    const importedCheckpoint = useRef(null);
    const [importedPendingSave, setImportedPendingSave] = useState(false);
    const persistAllowed = useRef(initial.warning == null);
    const [reportState, setReportState] = useState(null);
    const report =
        reportState?.data === data && reportState.inputKey === inputKey ? reportState.value : null;
    const setReport = (value) => setReportState(value == null ? null : { data, inputKey, value });
    const [error, setError] = useState(null);
    const [storageError, setStorageError] = useProgressionProjectStorage(
        project,
        initial.warning,
        persistAllowed
    );
    const [runningData, setRunningData] = useState(null);
    const running = runningData?.data === data && runningData.inputKey === inputKey;
    const setRunning = (value) => setRunningData(value ? { data, inputKey } : null);
    const revision = useRef(0);
    const transport = useRef(null);
    const importRevision = useRef(0);
    const fileInput = useRef(null);
    const projectInput = useRef(null);
    const runButton = useRef(null);
    const reportHeading = useRef(null);

    useEffect(
        () => () => {
            revision.current++;
            importRevision.current++;
            transport.current?.abort();
        },
        []
    );
    useEffect(() => {
        revision.current++;
        transport.current?.abort();
    }, [data, inputKey]);

    useEffect(() => {
        if (
            report &&
            (document.activeElement === runButton.current ||
                document.activeElement === document.body)
        ) {
            reportHeading.current?.focus();
        }
    }, [report]);

    const update = (change) => {
        setProgressError(null);
        pendingProgress.current = null;
        importedCheckpoint.current = null;
        setImportedPendingSave(false);
        persistAllowed.current = true;
        setStorageError(null);
        revision.current++;
        importRevision.current++;
        transport.current?.abort();
        setReport(null);
        setError(null);
        setRunning(false);
        const next = typeof change === "function" ? change(project) : change;
        if (next.characterClass !== project.characterClass)
            sharedProfession?.setProfession(next.characterClass);
        setProject(next);
    };
    const capture = (payload, name, nameSource) => {
        const target = stageFromPayload(payload, data, "target", name);
        if (nameSource === "CURRENT_BUILD") target.nameSource = nameSource;
        const weapon = data.items.find(
            (item) =>
                String(item.id) === String(target.payload.build.requestData.slots.weapon?.itemId)
        );
        update((previous) => ({
            ...previous,
            target,
            characterClass:
                sharedProfession && sharedProfession.profession !== "AUTO"
                    ? previous.characterClass
                    : weapon?.allowedClasses?.length === 1
                      ? weapon.allowedClasses[0]
                      : previous.characterClass,
        }));
    };
    const selectSource = (source) => {
        if (source === "file") {
            fileInput.current.click();
            return;
        }
        try {
            if (source === "current")
                capture(createSnapshot().payload, "Aktualny build", "CURRENT_BUILD");
            else {
                const build = builds.find((entry) => `build:${entry.id}` === source);
                if (!build) throw new Error("Wybrany build nie istnieje już w bibliotece.");
                capture(build.payload, build.name);
            }
        } catch (failure) {
            setError(failure.message);
        }
    };
    const loadBuildFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const version = ++importRevision.current;
        try {
            const build = await parseBuildFile(file, data);
            if (version === importRevision.current)
                capture(createBuildPayload(build), file.name.replace(/\.[^.]+$/, ""));
        } catch (failure) {
            if (version === importRevision.current) setError(failure.message);
        }
    };
    const loadProject = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const version = ++importRevision.current;
        try {
            if (file.size > 5 * 1024 * 1024) throw new Error("Plik projektu jest zbyt duży.");
            const loaded = parseProjectBackup(JSON.parse(await file.text()), data);
            if (version === importRevision.current) {
                update(loaded.project);
                importedCheckpoint.current = loaded.progress;
                if (loaded.project.legacyMigration)
                    setStorageError(
                        "Ze starszego projektu przyjęto ostatni etap jako cel. Etapy wcześniejsze zostaną wygenerowane ponownie."
                    );
            }
        } catch (failure) {
            if (version === importRevision.current) setError(failure.message);
        }
    };
    const run = async () => {
        const version = ++revision.current;
        transport.current?.abort();
        const controller = new AbortController();
        transport.current = controller;
        setReport(null);
        setError(null);
        setRunning(true);
        try {
            const response = await postCalculation(
                "/progression-path/plan",
                planningRequest(project, data),
                { signal: controller.signal }
            );
            const planKey = await progressionPlanKey(response.data);
            if (version === revision.current) {
                const local = readProgressionProgress();
                const imported = matchingCheckpoint(project, importedCheckpoint.current);
                const saved = imported ? { progress: imported, warning: null } : local;
                const levels = [
                    ...new Set(response.data.stages.map((entry) => entry.stage.characterLevel)),
                ];
                const progress = restoreProgressionProgress(
                    imported && imported.planKey !== planKey ? null : saved.progress,
                    inputKey,
                    planKey,
                    levels
                );
                if (imported) {
                    pendingProgress.current = {
                        version: 1,
                        inputKey,
                        planKey,
                        playerLevel: progress.playerLevel,
                        completed: progress.completed,
                        prepared: progress.prepared ?? [],
                    };
                    importedCheckpoint.current = pendingProgress.current;
                    setImportedPendingSave(true);
                }
                setReport({
                    ...response.data,
                    progressIdentity: { inputKey, planKey },
                    restoredProgress: progress,
                    progressWarning:
                        imported && imported.planKey !== planKey
                            ? "Plan z pliku nie jest zgodny z przeliczonym planem. Oznaczenia nie zostały przywrócone."
                            : saved.warning || progress.warning,
                });
                setProgressError(null);
            }
        } catch (failure) {
            if (version === revision.current && !controller.signal.aborted)
                setError(
                    failure.response?.data?.message ||
                        failure.message ||
                        "Nie udało się zaplanować ścieżki."
                );
        } finally {
            if (version === revision.current) setRunning(false);
        }
    };
    const saveProgress = (progress) => {
        const record = { version: 1, ...report.progressIdentity, ...progress };
        pendingProgress.current = record;
        if (importedPendingSave) {
            importedCheckpoint.current = record;
            return;
        }
        setProgressError(
            writeProgressionProgress(record)
                ? null
                : "Nie udało się zapisać postępu. Oznaczenia pozostają dostępne tylko w tej karcie."
        );
    };

    return (
        <main id="workspace-content" className="workbench progression-workspace">
            <header className="progression-heading">
                <div>
                    <h1>{t("Ścieżka rozwoju")}</h1>
                    <p>
                        {t(
                            "Porównaj obecny ekwipunek z celem i sprawdź, co przygotować na kolejnych poziomach."
                        )}
                    </p>
                </div>
                <div className="progression-actions">
                    <HelpButton topic="progression" />
                    <button
                        onClick={() =>
                            downloadProjectBackup(
                                project,
                                matchingCheckpoint(project, pendingProgress.current) ??
                                    matchingCheckpoint(project, importedCheckpoint.current) ??
                                    readProgressionProgress().progress
                            )
                        }
                    >
                        {t("Pobierz projekt")}
                    </button>
                    <button onClick={() => projectInput.current.click()}>
                        {t("Wczytaj projekt")}
                    </button>
                    <input
                        ref={projectInput}
                        hidden
                        type="file"
                        accept=".json"
                        onChange={loadProject}
                    />
                </div>
            </header>
            {error && (
                <p role="alert" className="progression-error">
                    {t(error)}
                </p>
            )}
            {storageError && <p role="status">{t(storageError)}</p>}
            {initialProgress.warning && !report && (
                <p role="status">{t(initialProgress.warning)}</p>
            )}
            {!report && initialProgress.progress?.inputKey === inputKey && (
                <p role="status">{t("Masz zapisany postęp. Odtwórz plan, aby kontynuować.")}</p>
            )}
            {importedPendingSave && report && (
                <div role="status">
                    <p>
                        {t(
                            "Przed zapisaniem postępu importowanego projektu zachowamy kopię poprzedniego postępu."
                        )}
                    </p>
                    {progressError && <p role="alert">{t(progressError)}</p>}
                    <button
                        onClick={() => {
                            if (persistImportedProgress(pendingProgress.current)) {
                                importedCheckpoint.current = null;
                                setImportedPendingSave(false);
                                setProgressError(null);
                            } else
                                setProgressError(
                                    "Nie udało się zapisać postępu. Oznaczenia pozostają dostępne tylko w tej karcie."
                                );
                        }}
                    >
                        {t("Zapisz przywrócony postęp")}
                    </button>
                </div>
            )}
            {progressError && report && !importedPendingSave && (
                <div role="alert">
                    <p>{t(progressError)}</p>
                    <button
                        onClick={() =>
                            setProgressError(
                                writeProgressionProgress(pendingProgress.current)
                                    ? null
                                    : progressError
                            )
                        }
                    >
                        {t("Ponów zapis")}
                    </button>
                </div>
            )}
            <div className="progression-sources">
                <section className="progression-source">
                    <h2>{t("Cel rozwoju")}</h2>
                    <p>{t("Wybierz końcowy build, do którego chcesz dojść.")}</p>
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
                <ProgressionStartingControls
                    project={project}
                    update={update}
                    builds={builds}
                    data={data}
                    createSnapshot={createSnapshot}
                />
            </div>
            <details className="progression-advanced">
                <summary>
                    <span>{t("Dodatkowe ustawienia")}</span>
                    <span className="progression-option-status">
                        {t(hasAdvancedSettings ? "Własne ustawienia" : "Domyślne ustawienia")}
                    </span>
                </summary>
                <p>
                    {t(
                        "Dostosuj częstotliwość wymiany, statystyki, resy i obowiązkowe przedmioty."
                    )}
                </p>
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
            {!project.target && (
                <p id={targetHintId} className="progression-run-hint">
                    {t("Wybierz docelowy build, aby zaplanować ścieżkę.")}
                </p>
            )}
            <button
                ref={runButton}
                className="progression-run"
                disabled={running || !project.target || cooldownSeconds > 0}
                aria-describedby={
                    cooldownSeconds > 0 ? cooldownId : !project.target ? targetHintId : undefined
                }
                onClick={run}
            >
                {t(
                    running
                        ? "Planowanie…"
                        : initialProgress.progress?.inputKey === inputKey
                          ? "Odtwórz plan"
                          : "Zaplanuj ścieżkę"
                )}
            </button>
            <CalculationCooldownNotice id={cooldownId} seconds={cooldownSeconds} />
            {running && <p role="status">{t("Generowanie planu…")}</p>}
            {report && (
                <ProgressionResult
                    report={report}
                    headingRef={reportHeading}
                    data={data}
                    mobile={mobile}
                    initialProgress={report.restoredProgress}
                    progressWarning={report.progressWarning}
                    onProgressChange={saveProgress}
                />
            )}
        </main>
    );
}
