import { useTranslation } from "../../shared/i18n/useTranslation";
const WorkspaceState = ({ loading, error, onRetry, id = "workspace-content" }) => {
    const { t } = useTranslation();

    if (loading)
        return (
            <section
                id={id || undefined}
                className="workspace-state"
                role="status"
                aria-live="polite"
            >
                <span className="workspace-state-spinner" aria-hidden="true" />
                <div>
                    <p className="section-kicker">{t("Przygotowanie warsztatu")}</p>
                    <h2>{t("Ładowanie danych gry")}</h2>
                    <p>
                        {t("Pobieramy przedmioty, orby, drify i reguły wymagane przez kalkulator.")}
                    </p>
                </div>
            </section>
        );
    if (error)
        return (
            <div
                id={id || undefined}
                role="alert"
                className="workspace-state workspace-state-error"
            >
                <span aria-hidden="true">!</span>
                <div>
                    <p className="section-kicker">{t("Brak danych źródłowych")}</p>
                    <h2>{t("Nie udało się uruchomić kalkulatora")}</h2>
                    <p>{t(error)}</p>
                    {onRetry && (
                        <button className="workspace-state-retry" type="button" onClick={onRetry}>
                            {t("Spróbuj ponownie")}
                        </button>
                    )}
                </div>
            </div>
        );
    return null;
};

export default WorkspaceState;
