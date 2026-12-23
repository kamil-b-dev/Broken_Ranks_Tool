import { useId } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import builderIcon from "../../assets/mobile/equipment-builder.webp?no-inline";
import optimizerIcon from "../../assets/mobile/drif-optimizer.webp?no-inline";
import progressionIcon from "../../assets/mobile/progression-path.webp?no-inline";
import libraryIcon from "../../assets/mobile/local-builds.webp?no-inline";
import "./home-actions.css";

function HomeAction({ label, description, icon, onClick, disabled, primary = false }) {
    const { t } = useTranslation();
    const descriptionId = useId();
    return (
        <div className={`home-task ${primary ? "home-task-primary" : ""}`}>
            <span className="home-task-icon" aria-hidden="true">
                {icon ? (
                    <img src={icon} alt="" />
                ) : (
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M4 13v6h16v-6M12 3v12m-4-4 4 4 4-4" />
                    </svg>
                )}
            </span>
            <span className="home-task-copy">
                <button
                    type="button"
                    className="home-task-button"
                    onClick={onClick}
                    disabled={disabled}
                    aria-describedby={descriptionId}
                >
                    {t(label)}
                </button>
                <span id={descriptionId}>{t(description)}</span>
            </span>
            <span className="home-task-arrow" aria-hidden="true">
                ›
            </span>
        </div>
    );
}

const HomeWorkspace = ({
    mobile = false,
    builds = [],
    hasWorkingBuild = false,
    disabled = false,
    onContinue,
    onImport,
    onOpenBuild,
    onOpenLibrary,
    onOpenProgression,
    onOpenOptimizer,
}) => {
    const { t, locale } = useTranslation();
    const Heading = mobile ? "h1" : "h2";
    const recent = [...builds]
        .sort(
            (left, right) =>
                (Date.parse(right.updatedAt || right.savedAt) || 0) -
                (Date.parse(left.updatedAt || left.savedAt) || 0)
        )
        .slice(0, 3);
    return (
        <main
            id="workspace-content"
            className={mobile ? "mobile-home home-actions-mobile" : "home-workspace"}
        >
            {!mobile && (
                <>
                    <div className="home-hero-art" aria-hidden="true" />
                    <div className="home-hero-shade" aria-hidden="true" />
                </>
            )}
            <div className="home-intro">
                <section className="home-welcome" aria-labelledby="home-title">
                    <span className="home-kicker">{t("Warsztat bohatera")}</span>
                    <Heading id="home-title">{t("Broken Ranks Tool")}</Heading>
                    <p className="home-lead">
                        {t(
                            "Zaplanuj ekwipunek, dobierz drify i sprawdź kolejne kroki rozwoju postaci."
                        )}
                    </p>
                </section>
                <div className="home-dashboard">
                    <section className="home-workflows" aria-labelledby="home-workflows-title">
                        <h3 id="home-workflows-title">{t("Co chcesz zrobić?")}</h3>
                        <div className="home-actions">
                            <HomeAction
                                primary
                                icon={builderIcon}
                                label={hasWorkingBuild ? "Kontynuuj build" : "Utwórz build"}
                                description={
                                    hasWorkingBuild
                                        ? "Wróć do roboczego ekwipunku."
                                        : "Wybierz wyposażenie i sprawdź statystyki."
                                }
                                onClick={onContinue}
                                disabled={disabled}
                            />
                            <HomeAction
                                label="Importuj build"
                                description="Otwórz zapisany plik, także z Broken HUD."
                                onClick={onImport}
                                disabled={disabled}
                            />
                            <HomeAction
                                icon={optimizerIcon}
                                label="Optymalizuj drify"
                                description="Dobierz kamienie do swoich celów."
                                onClick={onOpenOptimizer}
                                disabled={disabled}
                            />
                            <HomeAction
                                icon={progressionIcon}
                                label="Zaplanuj rozwój"
                                description="Sprawdź co kupić i ulepszyć po drodze."
                                onClick={onOpenProgression}
                                disabled={disabled}
                            />
                        </div>
                    </section>
                    <section className="home-recent" aria-labelledby="home-recent-title">
                        <div className="home-recent-heading">
                            <span className="home-library-icon" aria-hidden="true">
                                <img src={libraryIcon} alt="" />
                            </span>
                            <div>
                                <h3 id="home-recent-title">{t("Ostatnio zapisane buildy")}</h3>
                                <p>{t("Zapisy w tej przeglądarce")}</p>
                            </div>
                            <span
                                className="home-build-count"
                                aria-label={t("Liczba zapisanych buildów")}
                            >
                                {t(builds.length)}
                            </span>
                        </div>
                        {recent.length ? (
                            <ul>
                                {recent.map((build) => {
                                    const date = new Date(build.updatedAt || build.savedAt);
                                    return (
                                        <li key={build.id}>
                                            <span>
                                                <strong>{build.name}</strong>
                                                {Number.isFinite(date.getTime()) && (
                                                    <time dateTime={date.toISOString()}>
                                                        {date.toLocaleString(locale, {
                                                            dateStyle: "short",
                                                            timeStyle: "short",
                                                        })}
                                                    </time>
                                                )}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => onOpenBuild(build.id)}
                                                aria-label={t("Otwórz build: {0}", [build.name])}
                                            >
                                                {t("Otwórz")}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <div className="home-empty">
                                <p>{t("Nie masz jeszcze zapisanych buildów.")}</p>
                                <p>
                                    {t(
                                        "Utwórz lub zaimportuj build, a następnie zapisz go lokalnie."
                                    )}
                                </p>
                            </div>
                        )}
                        <button
                            className="home-library-button"
                            type="button"
                            onClick={onOpenLibrary}
                        >
                            {t("Otwórz bibliotekę")} <span aria-hidden="true">→</span>
                        </button>
                    </section>
                </div>
                <p className="home-storage-note">
                    {t(
                        "Twoje buildy są zapisywane lokalnie. Pamiętaj o kopii zapasowej przed zmianą urządzenia."
                    )}
                </p>
            </div>
        </main>
    );
};

export default HomeWorkspace;
