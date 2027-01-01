import { useTranslation } from "../../shared/i18n/useTranslation";
import { useId, useMemo, useRef, useState } from "react";
import ProgressionNumberInput from "./ProgressionNumberInput";
import ProgressionMilestone from "./ProgressionMilestone";
import ProgressionShoppingList from "./ProgressionShoppingList";
import {
    createProgressionView,
    nearestProgressionGroup,
    stoneDescription,
} from "./progressionReport";
import "./progression-report.css";

export default function ProgressionResult({
    report,
    headingRef,
    data,
    mobile = false,
    initialProgress,
    onProgressChange,
    progressWarning,
}) {
    const { t } = useTranslation();

    const { groups } = useMemo(() => createProgressionView(report, data, t), [report, data, t]);
    const [playerLevel, setPlayerLevel] = useState(initialProgress?.playerLevel ?? 1);
    const [completed, setCompleted] = useState(() => new Set(initialProgress?.completed ?? []));
    const [prepared, setPrepared] = useState(() => new Set(initialProgress?.prepared ?? []));
    const [expandedLevel, setExpandedLevel] = useState(
        () =>
            nearestProgressionGroup(
                groups,
                initialProgress?.playerLevel ?? 1,
                new Set(initialProgress?.completed ?? [])
            )?.level ?? groups[0]?.level
    );
    const idPrefix = useId();
    const timelineRef = useRef(null);
    const next = nearestProgressionGroup(groups, playerLevel, completed);
    const changeLevel = (level) => {
        setPlayerLevel(level);
        onProgressChange?.({
            playerLevel: level,
            completed: [...completed],
            prepared: [...prepared],
        });
        setExpandedLevel(nearestProgressionGroup(groups, level, completed)?.level ?? null);
    };
    const complete = (group) => {
        const updated = new Set(completed);
        if (updated.has(group.level)) updated.delete(group.level);
        else updated.add(group.level);
        setCompleted(updated);
        onProgressChange?.({ playerLevel, completed: [...updated], prepared: [...prepared] });
        if (updated.has(group.level) && expandedLevel === group.level)
            setExpandedLevel(nearestProgressionGroup(groups, playerLevel, updated)?.level ?? null);
    };
    return (
        <section className="progression-report" aria-label={t("Wynik planowania")}>
            {progressWarning && <p role="status">{t(progressWarning)}</p>}
            <div className="progression-report-heading">
                <h2 ref={headingRef} tabIndex={-1}>
                    {t(groups.length ? "Plan rozwoju" : "Brak pełnej ścieżki")}
                </h2>
                {groups.length > 0 && (
                    <div className="progression-progress">
                        <span role="status">
                            {t("Wykonane etapy: ")}
                            {t(completed.size)}
                            {t(" z ")}
                            {t(groups.length)}
                        </span>
                        <progress aria-hidden="true" value={completed.size} max={groups.length} />
                    </div>
                )}
            </div>
            {groups.length > 0 ? (
                <>
                    <div className="progression-plan-navigation">
                        <label>
                            {t("Twój poziom")}
                            <ProgressionNumberInput
                                min="1"
                                max={groups.at(-1).level}
                                value={playerLevel}
                                onCommit={changeLevel}
                            />
                        </label>
                        <p>
                            {t(
                                "Podaj swój aktualny poziom, aby zobaczyć najbliższy niewykonany etap."
                            )}
                        </p>
                    </div>
                    {next ? (
                        <section
                            className="progression-next-summary"
                            aria-label={t("Co zrobić teraz?")}
                        >
                            <div>
                                <h3>{t("Co zrobić teraz?")}</h3>
                                <p className="progression-next-title">{t(next.title)}</p>
                                <dl className="progression-next-counts">
                                    <div>
                                        <dt>{t("Przygotuj")}</dt>
                                        <dd>{next.prepareCount}</dd>
                                    </div>
                                    <div>
                                        <dt>{t("Ulepsz")}</dt>
                                        <dd>{next.upgradeCount}</dd>
                                    </div>
                                    <div>
                                        <dt>{t("Przenieś")}</dt>
                                        <dd>{next.moveCount}</dd>
                                    </div>
                                </dl>
                            </div>
                            <button
                                onClick={() => {
                                    setExpandedLevel(next.level);
                                    const stage = timelineRef.current?.querySelector(
                                        `[data-level="${next.level}"] .progression-stage-toggle`
                                    );
                                    stage?.focus({ preventScroll: true });
                                    stage?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
                                }}
                            >
                                {t("Najbliższy etap: poziom ")}
                                {t(next.level)}
                            </button>
                        </section>
                    ) : (
                        <p className="progression-all-done">
                            {t(
                                completed.size === groups.length
                                    ? "Wszystkie etapy odhaczone."
                                    : "Brak kolejnych etapów od Twojego poziomu. Wcześniejsze etapy są dostępne na osi czasu."
                            )}
                        </p>
                    )}
                    {report.warnings.length > 0 && (
                        <details className="progression-assumptions">
                            <summary>{t("Założenia planu")}</summary>
                            {report.warnings.map((warning) => (
                                <p key={warning}>{t(warning)}</p>
                            ))}
                        </details>
                    )}
                </>
            ) : (
                report.warnings.map((warning) => (
                    <p key={warning} role="status">
                        {t(warning)}
                    </p>
                ))
            )}
            {groups.length > 0 && (
                <ProgressionShoppingList
                    groups={groups}
                    data={data}
                    completed={completed}
                    playerLevel={playerLevel}
                    prepared={prepared}
                    initialScope="next"
                    onPreparedChange={(updated) => {
                        setPrepared(updated);
                        onProgressChange?.({
                            playerLevel,
                            completed: [...completed],
                            prepared: [...updated],
                        });
                    }}
                />
            )}
            {groups.length > 0 && (
                <h3 className="progression-timeline-label">{t("Pełna oś czasu")}</h3>
            )}
            <ol
                ref={timelineRef}
                className="progression-timeline"
                aria-label={t("Etapy według poziomu")}
            >
                {groups.map((group) => (
                    <ProgressionMilestone
                        key={group.level}
                        group={group}
                        data={data}
                        mobile={mobile}
                        resSlots={report.resSlots ?? []}
                        idPrefix={idPrefix}
                        expanded={expandedLevel === group.level}
                        recommended={next?.level === group.level}
                        completed={completed.has(group.level)}
                        onToggle={() =>
                            setExpandedLevel(expandedLevel === group.level ? null : group.level)
                        }
                        onComplete={() => complete(group)}
                    />
                ))}
            </ol>
            {report.remainingDrifs.length > 0 && (
                <details className="progression-spare">
                    <summary>
                        {t("Pozostałe wolne drify (")}
                        {t(report.remainingDrifs.length)})
                    </summary>
                    <ul>
                        {report.remainingDrifs.map((stone) => (
                            <li key={stone.instanceId}>
                                {t(
                                    stoneDescription("drif", stone.templateId, stone.level, data, t)
                                )}
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </section>
    );
}
