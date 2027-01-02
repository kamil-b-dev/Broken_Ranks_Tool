import { useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { downloadBuildText } from "../builds/buildDownloads";

/** Offers the exact unreadable draft rather than the replacement configuration. */
export default function OptimizerDraftRecovery({ raw, onDismiss }) {
    const { t } = useTranslation();
    const [downloadFailed, setDownloadFailed] = useState(false);
    if (raw == null) return null;
    return (
        <div className="build-file-notice build-file-notice-warning storage-warning" role="status">
            <p>{t("Nie udało się odczytać poprzedniego szkicu optymalizatora.")}</p>
            <div className="storage-warning-actions">
                <button
                    type="button"
                    onClick={() => {
                        try {
                            downloadBuildText(raw, "broken-ranks-optimizer-draft-recovery.json");
                            setDownloadFailed(false);
                        } catch {
                            setDownloadFailed(true);
                        }
                    }}
                >
                    {t("Pobierz oryginalny szkic optymalizatora")}
                </button>
                <button type="button" onClick={onDismiss}>
                    {t("Zamknij komunikat")}
                </button>
            </div>
            {downloadFailed && (
                <p role="alert">{t("Nie udało się pobrać kopii danych. Spróbuj ponownie.")}</p>
            )}
        </div>
    );
}
