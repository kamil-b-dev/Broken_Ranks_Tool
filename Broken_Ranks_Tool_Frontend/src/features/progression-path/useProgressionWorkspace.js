import { useEffect, useMemo, useRef, useState } from "react";
import { postCalculation } from "../../shared/api/calculationCooldown";
import { useProfession } from "../../shared/state/ProfessionContext";
import { parseBuildFile } from "../builds/buildFile";
import { createBuildPayload } from "../builds/buildPayload";
import { readProjectDraft, stageFromPayload, planningRequest } from "./progressionProject";
import {
    downloadProjectBackup,
    matchingCheckpoint,
    parseProjectBackup,
} from "./progressionProjectBackup";
import { createProgressionProgressStore } from "./progressionProgressStore";
import useProgressionProjectStorage from "./useProgressionProjectStorage";
import {
    progressionInputKey,
    progressionPlanKey,
    readProgressionProgress,
    restoreProgressionProgress,
} from "./progressionProgress";

// Leave time for the server's 30-second search budget and the response to arrive.
const PLANNING_REQUEST_TIMEOUT_MS = 60_000;
const PROGRESS_SAVE_ERROR =
    "Nie udało się zapisać postępu. Oznaczenia pozostają dostępne tylko w tej karcie.";
const PROGRESS_CONFLICT =
    "Postęp zmienił się w innej karcie. Pobierz projekt lub odśwież stronę przed zapisem.";

/** Owns project edits, cancellation, report identity and local progress persistence. */
export default function useProgressionWorkspace({ builds, templates, gameRules, createSnapshot }) {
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
    const [progressStore] = useState(createProgressionProgressStore);
    const progressWriteRevision = useRef(0);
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
        persistAllowed,
        initial.preservePrevious,
        initial.raw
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
            progressWriteRevision.current++;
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
        progressWriteRevision.current++;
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
                { signal: controller.signal, timeout: PLANNING_REQUEST_TIMEOUT_MS }
            );
            const planKey = await progressionPlanKey(response.data);
            if (version !== revision.current) return;
            const local = await progressStore.refresh();
            if (version === revision.current) {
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
    const writeProgress = (record, preservePrevious = false) => {
        const version = ++progressWriteRevision.current;
        void progressStore.save(record, { preservePrevious }).then((result) => {
            if (version !== progressWriteRevision.current) return;
            setProgressError(
                result === "saved"
                    ? null
                    : result === "conflict"
                      ? PROGRESS_CONFLICT
                      : PROGRESS_SAVE_ERROR
            );
            if (result === "saved" && preservePrevious) {
                importedCheckpoint.current = null;
                setImportedPendingSave(false);
            }
        });
    };
    const saveProgress = (progress) => {
        const record = { version: 1, ...report.progressIdentity, ...progress };
        pendingProgress.current = record;
        if (importedPendingSave) {
            progressWriteRevision.current++;
            importedCheckpoint.current = record;
            return;
        }
        writeProgress(record);
    };

    const exportProject = () =>
        downloadProjectBackup(
            project,
            matchingCheckpoint(project, pendingProgress.current) ??
                matchingCheckpoint(project, importedCheckpoint.current) ??
                readProgressionProgress().progress
        );
    const persistRestoredProgress = () => writeProgress(pendingProgress.current, true);
    const retryProgressSave = () => writeProgress(pendingProgress.current);

    return {
        data,
        project,
        hasAdvancedSettings,
        initialProgress,
        inputKey,
        progressError,
        progressConflict: progressError === PROGRESS_CONFLICT,
        importedPendingSave,
        report,
        error,
        storageError,
        running,
        fileInput,
        projectInput,
        runButton,
        reportHeading,
        update,
        selectSource,
        loadBuildFile,
        loadProject,
        run,
        saveProgress,
        exportProject,
        persistRestoredProgress,
        retryProgressSave,
    };
}
