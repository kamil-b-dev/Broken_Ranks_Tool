import { useEffect, useRef, useState } from "react";
import {
    readAnalysisArchive,
    importAnalysisArchive,
    exportAnalysisArchive,
    saveAnalysis,
    removeAnalysis,
    recoverAnalysisArchive,
    ANALYSIS_ARCHIVE_KEY,
    MAX_SAVED_ANALYSES,
} from "./analysisArchiveStorage";
import OptimizerReportColumn from "../OptimizerReportColumn";
import { downloadBuildText } from "../../builds/buildDownloads";
import { SLOTS } from "../../../shared/domain/equipment/equipmentSlots";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import "./analysis-archive.css";

const modeLabels = {
    ADVISOR: "Doradca",
    REORGANIZE: "Reorganizacja",
    BUILD_FROM_SCRATCH: "Optymalizator",
};

export default function AnalysisArchive({ document, busy, data, gameRules = {} }) {
    const { t, locale } = useTranslation();
    const [state, setState] = useState(() => {
        try {
            return { entries: readAnalysisArchive() };
        } catch (error) {
            return { entries: [], error: error.message, damaged: true };
        }
    });
    const [selected, setSelected] = useState(null);
    const [variant, setVariant] = useState(0);
    const [saving, setSaving] = useState(false);
    const [mode, setMode] = useState("");
    const [pendingDelete, setPendingDelete] = useState(null);
    const previewHeading = useRef(null);
    const previewTrigger = useRef(null);
    useEffect(() => {
        if (selected) previewHeading.current?.focus();
    }, [selected]);
    const visibleEntries = state.entries
        .filter((record) => !mode || record.document.status.mode === mode)
        .slice()
        .reverse();
    const importInput = useRef(null);
    const perform = async (operation) => {
        setSaving(true);
        try {
            setState({ entries: await operation() });
        } catch (error) {
            setState((previous) => ({ ...previous, error: error.message }));
        } finally {
            setSaving(false);
        }
    };
    const entry = state.entries.find((value) => value.id === selected);
    const status = entry?.document.status;
    const formatDate = (value) => {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? value
            : new Intl.DateTimeFormat(locale, {
                  dateStyle: "medium",
                  timeStyle: "short",
              }).format(date);
    };
    return (
        <div className="analysis-archive" role="region" aria-label={t("Archiwum analiz")}>
            <div className="analysis-archive-body">
                <div className="analysis-archive-toolbar">
                    <button
                        type="button"
                        className="analysis-archive-action analysis-archive-save"
                        disabled={
                            state.damaged || busy || saving || !document?.status || !document?.input
                        }
                        onClick={() => perform(() => saveAnalysis(document))}
                    >
                        {t("Zapisz pełną analizę")}
                    </button>
                    {!state.damaged && (
                        <>
                            <button
                                type="button"
                                className="analysis-archive-action"
                                disabled={saving}
                                onClick={() => importInput.current.click()}
                            >
                                {t("Wczytaj analizy")}
                            </button>
                            <input
                                ref={importInput}
                                hidden
                                type="file"
                                aria-label={t("Plik analiz")}
                                accept=".json,application/json"
                                disabled={saving}
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    event.target.value = "";
                                    if (file) perform(() => importAnalysisArchive(file));
                                }}
                            />
                            <button
                                type="button"
                                className="analysis-archive-action"
                                disabled={saving || !state.entries.length}
                                onClick={() => {
                                    try {
                                        downloadBuildText(
                                            exportAnalysisArchive(),
                                            "broken-ranks-analysis-archive.json"
                                        );
                                    } catch (error) {
                                        setState((previous) => ({
                                            ...previous,
                                            error: error.message,
                                        }));
                                    }
                                }}
                            >
                                {t("Pobierz całe archiwum analiz")}
                            </button>
                        </>
                    )}
                    {!state.damaged && (
                        <span className="analysis-archive-count">
                            {state.entries.length} / {MAX_SAVED_ANALYSES}
                        </span>
                    )}
                </div>
                <p className="analysis-archive-hint">
                    {t(
                        "Analizy są zapisane lokalnie. Otwórz wynik lub pobierz go jako osobny plik."
                    )}
                </p>
                {!state.damaged && state.entries.length > 0 && (
                    <div className="analysis-archive-filters">
                        <label>
                            {t("Tryb analizy")}
                            <select
                                value={mode}
                                onChange={(event) => {
                                    setMode(event.target.value);
                                    setSelected(null);
                                    setVariant(0);
                                    setPendingDelete(null);
                                }}
                            >
                                <option value="">{t("Wszystkie")}</option>
                                {Object.entries(modeLabels).map(([key, label]) => (
                                    <option key={key} value={key}>
                                        {t(label)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <span aria-live="polite">
                            {t("Widoczne: {0} z {1}", [
                                visibleEntries.length,
                                state.entries.length,
                            ])}
                        </span>
                    </div>
                )}
                {state.error && (
                    <div className="analysis-archive-error" role="alert">
                        <p>{t(state.error)}</p>
                        <div className="analysis-archive-actions">
                            {state.damaged && (
                                <button
                                    type="button"
                                    className="analysis-archive-action"
                                    disabled={saving}
                                    onClick={() => perform(recoverAnalysisArchive)}
                                >
                                    {t("Zachowaj kopię i odblokuj archiwum")}
                                </button>
                            )}
                            <button
                                type="button"
                                className="analysis-archive-action"
                                onClick={() =>
                                    downloadBuildText(
                                        localStorage.getItem(ANALYSIS_ARCHIVE_KEY) || "",
                                        "analysis-recovery.json"
                                    )
                                }
                            >
                                {t("Pobierz kopię archiwum")}
                            </button>
                        </div>
                    </div>
                )}
                <div className={`analysis-archive-layout ${entry ? "has-preview" : ""}`}>
                    <ul className="analysis-archive-list">
                        {visibleEntries.map((record) => (
                            <li className="analysis-archive-record" key={record.id}>
                                <button
                                    type="button"
                                    className="analysis-archive-select"
                                    aria-pressed={record.id === selected}
                                    onClick={(event) => {
                                        previewTrigger.current = event.currentTarget;
                                        setSelected(record.id);
                                        setVariant(0);
                                    }}
                                >
                                    <strong>
                                        {t(modeLabels[record.document.status.mode] || "Analiza")}
                                    </strong>
                                    <time dateTime={record.savedAt}>
                                        {formatDate(record.savedAt)}
                                    </time>
                                    <span className="analysis-archive-preview-label">
                                        {t(
                                            record.id === selected
                                                ? "Otwarty wynik"
                                                : "Otwórz wynik"
                                        )}{" "}
                                        →
                                    </span>
                                </button>
                                <div className="analysis-archive-actions">
                                    <button
                                        type="button"
                                        className="analysis-archive-action"
                                        onClick={() =>
                                            downloadBuildText(
                                                JSON.stringify(record, null, 2),
                                                "broken-ranks-analysis.json"
                                            )
                                        }
                                    >
                                        {t("Pobierz analizę")}
                                    </button>
                                    <button
                                        type="button"
                                        className="analysis-archive-action analysis-archive-delete"
                                        disabled={saving}
                                        onClick={() => {
                                            if (pendingDelete !== record.id) {
                                                setPendingDelete(record.id);
                                                return;
                                            }
                                            setPendingDelete(null);
                                            perform(() => removeAnalysis(record.id));
                                        }}
                                    >
                                        {t(
                                            pendingDelete === record.id
                                                ? "Potwierdź usunięcie"
                                                : "Usuń analizę"
                                        )}
                                    </button>
                                    {pendingDelete === record.id && (
                                        <button
                                            type="button"
                                            className="analysis-archive-action"
                                            onClick={() => setPendingDelete(null)}
                                        >
                                            {t("Anuluj")}
                                        </button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                    {!visibleEntries.length && !state.damaged && (
                        <p className="analysis-archive-empty">
                            {t(
                                state.entries.length
                                    ? "Brak analiz w tym trybie."
                                    : "Brak zapisanych analiz."
                            )}
                        </p>
                    )}
                    {entry && (
                        <section className="analysis-archive-preview">
                            <div className="analysis-archive-preview-heading">
                                <h3 ref={previewHeading} tabIndex={-1}>
                                    {t("Zapisany wynik analizy")}
                                </h3>
                                <button
                                    type="button"
                                    className="analysis-archive-action"
                                    onClick={() => {
                                        setSelected(null);
                                        setVariant(0);
                                        previewTrigger.current?.focus();
                                    }}
                                >
                                    {t("Zamknij podgląd")}
                                </button>
                            </div>
                            <details className="analysis-archive-input">
                                <summary>{t("Build wejściowy")}</summary>
                                {SLOTS.flatMap(({ key, label }) => {
                                    const slot =
                                        entry.document.input.payload?.build?.requestData?.slots?.[
                                            key
                                        ];
                                    const item = data?.items?.find(
                                        (candidate) => String(candidate.id) === String(slot?.itemId)
                                    );
                                    return item
                                        ? [
                                              <p key={key}>
                                                  {t(label)}: {item.name} · {slot.itemStars ?? 1}★
                                              </p>,
                                          ]
                                        : [];
                                })}
                            </details>
                            <OptimizerReportColumn
                                embedded
                                advisory={status.mode === "ADVISOR"}
                                status={{
                                    ...status,
                                    reorganizationStatChanges:
                                        status.reorganizationStatChanges ?? [],
                                    applied: false,
                                }}
                                displayedVariant={status.nextVariants?.[variant]}
                                currentDetails={[]}
                                maxCaps={gameRules.drifMaxCaps || {}}
                                translations={gameRules.bonusTranslations || {}}
                                activeVariantIndex={variant}
                                onSelectVariant={(_, index) => setVariant(index)}
                            />
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
