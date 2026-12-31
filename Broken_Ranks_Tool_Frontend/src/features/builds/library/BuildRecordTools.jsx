import { useState } from "react";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { calculateEquipmentStats } from "../../../shared/api/equipmentApi";
import { parseBuildPayload } from "../buildFile";
import { createBuildShareLink } from "../sharing/buildShare";

export default function BuildRecordTools({ record, data, library }) {
    const { t } = useTranslation();
    const [notes, setNotes] = useState(record.notes || "");
    const [version, setVersion] = useState("0");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [link, setLink] = useState("");
    const run = async (action) => {
        setError("");
        setBusy(true);
        try {
            await action();
        } catch (failure) {
            setError(failure.response?.data?.message || failure.message);
        } finally {
            setBusy(false);
        }
    };
    return (
        <details className="build-record-tools">
            <summary>{t("Opis")}</summary>
            <label>
                {t("Notatka")}
                <textarea
                    value={notes}
                    maxLength={2000}
                    onChange={(event) => setNotes(event.target.value)}
                />
            </label>
            <div className="build-record-actions">
                <button
                    type="button"
                    disabled={!library?.updateMetadata || busy}
                    onClick={() => run(() => library.updateMetadata(record.id, { notes }))}
                >
                    {t("Zapisz opis")}
                </button>
                <button
                    type="button"
                    disabled={busy || !library?.updateCalculation}
                    onClick={() =>
                        run(async () => {
                            const parsed = parseBuildPayload(record.payload, data);
                            const response = await calculateEquipmentStats(parsed.requestData);
                            await library.updateCalculation(
                                record.id,
                                JSON.stringify(record.payload),
                                response
                            );
                        })
                    }
                >
                    {t("Przelicz statystyki")}
                </button>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                        run(async () => {
                            const parsed = parseBuildPayload(record.payload, data);
                            const response = await calculateEquipmentStats(parsed.requestData);
                            setLink(
                                createBuildShareLink({
                                    ...record,
                                    stats: response.stats || response,
                                })
                            );
                        })
                    }
                >
                    {t("Udostępnij link")}
                </button>
            </div>
            {!!record.revisions?.length && (
                <div className="build-tools-row">
                    <label>
                        {t("Wersja buildu")}
                        <select
                            value={version}
                            onChange={(event) => setVersion(event.target.value)}
                        >
                            {record.revisions.map((entry, index) => (
                                <option
                                    key={index}
                                    value={index}
                                >{`${index + 1} · ${entry.updatedAt}`}</option>
                            ))}
                        </select>
                    </label>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                            run(() => {
                                parseBuildPayload(record.revisions[Number(version)].payload, data);
                                return library.restoreVersion(record.id, Number(version));
                            })
                        }
                    >
                        {t("Przywróć wersję")}
                    </button>
                </div>
            )}
            {link && (
                <label>
                    {t("Link do podglądu")}
                    <textarea readOnly value={link} onFocus={(event) => event.target.select()} />
                </label>
            )}
            {error && <p role="alert">{t(error)}</p>}
        </details>
    );
}
