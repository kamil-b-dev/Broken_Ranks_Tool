import { useTranslation } from "../../shared/i18n/useTranslation";
import HelpButton from "../help/HelpButton";
import { useId } from "react";
import { useCalculationCooldown } from "../../shared/api/useCalculationCooldown";
import CalculationCooldownNotice from "../../shared/ui/CalculationCooldownNotice";
import ProgressionResult from "./ProgressionResult";
import ProgressionStartingControls from "./ProgressionStartingControls";
import ProgressionTargetControls from "./ProgressionTargetControls";
import ProgressionAdvancedSettings from "./ProgressionAdvancedSettings";
import useProgressionWorkspace from "./useProgressionWorkspace";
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
    const {
        data,
        project,
        hasAdvancedSettings,
        initialProgress,
        inputKey,
        progressError,
        progressConflict,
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
    } = useProgressionWorkspace({ builds, templates, gameRules, createSnapshot });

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
                    <button onClick={exportProject}>{t("Pobierz projekt")}</button>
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
                    {!progressConflict && (
                        <button onClick={persistRestoredProgress}>
                            {t("Zapisz przywrócony postęp")}
                        </button>
                    )}
                </div>
            )}
            {progressError && report && !importedPendingSave && (
                <div role="alert">
                    <p>{t(progressError)}</p>
                    {!progressConflict && (
                        <button onClick={retryProgressSave}>{t("Ponów zapis")}</button>
                    )}
                </div>
            )}
            <div className="progression-sources">
                <ProgressionTargetControls
                    project={project}
                    update={update}
                    builds={builds}
                    selectSource={selectSource}
                    fileInput={fileInput}
                    loadBuildFile={loadBuildFile}
                />
                <ProgressionStartingControls
                    project={project}
                    update={update}
                    builds={builds}
                    data={data}
                    createSnapshot={createSnapshot}
                />
            </div>
            <ProgressionAdvancedSettings
                project={project}
                update={update}
                data={data}
                hasAdvancedSettings={hasAdvancedSettings}
            />
            {!project.target && (
                <p id={targetHintId} className="sr-only">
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
