import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useOptimizerLabelContext } from "../optimizerLabelContext";
import { SLOTS } from "../../../shared/domain/equipment/equipmentSlots";

const Route = ({ from, to, fromCategory, toCategory }) => {
    const { t } = useTranslation();
    return (
        <div className="reorganization-route" role="group" aria-label={t("{0} → {1}", [from, to])}>
            <span className="reorganization-route-from" {...modifierCategoryAttrs(fromCategory)}>
                {from}
            </span>
            <span aria-hidden="true" className="reorganization-route-arrow">
                →
            </span>
            <strong className="reorganization-route-to" {...modifierCategoryAttrs(toCategory)}>
                {to}
            </strong>
        </div>
    );
};

export default function ReorganizationReport({
    report,
    statChanges = [],
    translations = {},
    undo,
    task,
}) {
    const { t } = useTranslation();
    const { getName, getCategory, getDrifName } = useOptimizerLabelContext();
    const drifName = (name) => getDrifName({ name }, name) || name;
    if (!report) return null;
    const location = (value) => {
        if (!value) return t("Plecak");
        const [slot, index] = value.split(":");
        return `${t(SLOTS.find((entry) => entry.key === slot)?.label || slot)}${report.itemNames?.[slot] ? ` · ${report.itemNames[slot]}` : ""}, ${t("gniazdo {0}", [Number(index) + 1])}`;
    };
    const operations = report.sequence?.operations || [];
    return (
        <section
            className="optimizer-report-section reorganization-report"
            data-reorganization-task={task}
            aria-label={t("Wynik reorganizacji")}
        >
            {report.sequence?.extraSlotsNeeded > 0 && (
                <p className="reorganization-preflight reorganization-report-warning" role="status">
                    {t(
                        "Przed wykonaniem tej instrukcji zwolnij dodatkowo {0} miejsc w plecaku na tymczasowo wyjmowane kamienie.",
                        [report.sequence.extraSlotsNeeded]
                    )}
                </p>
            )}
            {report.sequence?.unavailable && (
                <p className="reorganization-report-warning">
                    {t(
                        "Nie udało się potwierdzić kolejności wykonania. Poniżej podano wyłącznie rozmieszczenie docelowe."
                    )}
                </p>
            )}
            <header className="reorganization-report-heading">
                <h5>{t(operations.length ? "Instrukcja wykonania" : "Rozmieszczenie kamieni")}</h5>
                {undo}
            </header>
            {report.reservationSummary && (
                <section
                    className="reorganization-reservation-summary"
                    aria-label={t("Miejsce po reorganizacji")}
                >
                    <strong>{t(report.reservationSummary.label)}</strong>
                    <dl className="reorganization-space-metrics">
                        <div>
                            <dt>{t("Wolne gniazda")}</dt>
                            <dd>{t(report.reservationSummary.freeSockets)}</dd>
                        </div>
                        <div>
                            <dt>{t("Wolna pojemność")}</dt>
                            <dd>{t(report.reservationSummary.freeCapacity)}</dd>
                        </div>
                    </dl>
                </section>
            )}
            {operations.length ? (
                <ol className="reorganization-operations">
                    {operations.map((operation, index) => {
                        const upgrade = operation.kind === "UPGRADE";
                        const temporary = operation.kind === "REMOVE" && operation.temporary;
                        const label = upgrade
                            ? operations
                                  .slice(0, index)
                                  .some((previous) => previous.kind !== "UPGRADE")
                                ? "Po przełożeniu ulepsz:"
                                : "Ulepsz:"
                            : temporary
                              ? "Wyjmij tymczasowo"
                              : operation.kind === "REMOVE"
                                ? "Odłóż do plecaka"
                                : operation.kind === "INSERT"
                                  ? "Wstaw"
                                  : "Przenieś";
                        return (
                            <li
                                key={index}
                                className={`reorganization-operation ${temporary ? "is-temporary" : ""}`}
                            >
                                <div className="reorganization-operation-heading">
                                    <strong>{t(label)}</strong>
                                    {!upgrade && (
                                        <span
                                            {...modifierCategoryAttrs(
                                                getCategory?.(operation.name)
                                            )}
                                        >
                                            {t("{0} ({1}, {2} lvl)", [
                                                t(drifName(operation.name)),
                                                t(operation.size),
                                                operation.level,
                                            ])}
                                        </span>
                                    )}
                                </div>
                                {upgrade ? (
                                    <>
                                        <Route
                                            fromCategory={getCategory?.(operation.name)}
                                            toCategory={getCategory?.(operation.targetName)}
                                            from={t("{0} {1} lvl", [
                                                t(drifName(operation.name)),
                                                operation.level,
                                            ])}
                                            to={t("{0} {1} lvl", [
                                                t(drifName(operation.targetName)),
                                                operation.targetLevel,
                                            ])}
                                        />
                                        <p className="reorganization-operation-location">
                                            {location(operation.to)}
                                        </p>
                                    </>
                                ) : (
                                    <Route
                                        from={location(operation.from)}
                                        to={location(
                                            operation.kind === "REMOVE" ? null : operation.to
                                        )}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ol>
            ) : report.moves.length ? (
                <ul className="reorganization-destination-list">
                    {report.moves.map((move, index) => (
                        <li key={index}>
                            <strong {...modifierCategoryAttrs(getCategory?.(move.name))}>
                                {t(drifName(move.name))}
                            </strong>
                            <Route from={t(move.from)} to={t(move.to)} />
                        </li>
                    ))}
                </ul>
            ) : (
                <p>{t("Kamienie pozostają w dotychczasowych gniazdach.")}</p>
            )}
            {!operations.length &&
                (report.upgrades || (report.upgrade ? [report.upgrade] : [])).map(
                    (upgrade, index) => (
                        <p key={index}>
                            <strong>
                                {t(
                                    upgrade.maximizeLevel
                                        ? "Znaleziony poziom:"
                                        : "Po przełożeniu ulepsz:"
                                )}
                            </strong>{" "}
                            <span {...modifierCategoryAttrs(getCategory?.(upgrade.name))}>
                                {t(drifName(upgrade.name))}
                            </span>{" "}
                            {upgrade.before} →{" "}
                            <span {...modifierCategoryAttrs(getCategory?.(upgrade.targetName))}>
                                {t(drifName(upgrade.targetName))}
                            </span>{" "}
                            {upgrade.after} lvl · {t(upgrade.destination)}
                        </p>
                    )
                )}
            {report.capacities.length > 0 && (
                <>
                    <h5>{t("Wykorzystana pojemność")}</h5>
                    <ul className="reorganization-comparison">
                        {report.capacities.map((row) => (
                            <li key={row.slot}>
                                <span>{t(row.slot)}</span>
                                <Route
                                    from={`${row.before}/${row.capacity}`}
                                    to={`${row.after}/${row.capacity}`}
                                />
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {statChanges.length > 0 && (
                <>
                    <h5>{t("Zmiany statystyk")}</h5>
                    <ul className="reorganization-comparison">
                        {statChanges.map((change) => (
                            <li key={change.statKey}>
                                <span
                                    {...modifierCategoryAttrs(
                                        getCategory?.(change.statKey),
                                        change.statKey
                                    )}
                                >
                                    {t(
                                        getName(
                                            change.statKey,
                                            translations[change.statKey] || change.statKey
                                        )
                                    )}
                                </span>
                                <Route from={t(change.finalValue)} to={t(change.variantValue)} />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
