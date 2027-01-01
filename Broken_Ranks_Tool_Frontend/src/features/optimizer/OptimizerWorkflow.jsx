import { useTranslation } from "../../shared/i18n/useTranslation";
import { OPTIMIZER_MODE_COPY } from "./optimizerModeCopy";
import { OptimizerModeNavigation } from "./OptimizerSettingsPanel";
import "./styles/optimizer-workflow.css";
import "./styles/optimizer-hierarchy.css";
import "./advisor/advisor-workshop.css";
import "./reorganization/reorganization-workshop.css";
import "./reorganization/reorganization-materials.css";

export function OptimizerWorkflowIntro({ settings, onChange, disabled, onPick }) {
    const { t } = useTranslation();
    return (
        <section className="optimizer-workflow-intro" aria-label={t("Wybierz zadanie")}>
            <div className="optimizer-workflow-intro-caption">
                <span className="optimizer-workflow-kicker">{t("Warsztat drifów")}</span>
                <h2>{t("Co chcesz osiągnąć?")}</h2>
                <p>{t("Wybierz jedno z trzech narzędzi. Każde ma własny cel i sposób pracy.")}</p>
            </div>
            <OptimizerModeNavigation
                settings={settings}
                onChange={onChange}
                disabled={disabled}
                onPick={onPick}
            />
            <p className="optimizer-workflow-current-copy">
                {t(OPTIMIZER_MODE_COPY[settings.mode])}
            </p>
        </section>
    );
}

export function OptimizerPhaseHeading({ number, title, description, headingRef, children }) {
    const { t } = useTranslation();
    return (
        <header className="optimizer-phase-heading">
            <span className="optimizer-phase-number" aria-hidden="true">
                {number}
            </span>
            <div>
                <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
                    {t(title)}
                </h2>
                {description && <p className="optimizer-phase-description">{t(description)}</p>}
            </div>
            {children}
        </header>
    );
}
