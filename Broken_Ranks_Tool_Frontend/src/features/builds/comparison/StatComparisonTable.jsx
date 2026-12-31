import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { formatComparisonValue } from "./comparisonValues";

const formatDrifSource = (entry, t, names, label) => {
    const levels = [
        ...new Set(
            entry.locations.map((location) => location.level).filter((level) => level != null)
        ),
    ].sort((a, b) => a - b);
    const name = !names || (names.mode === "DRIFS" && entry.name !== label) ? entry.name : "";
    const count = `×${entry.locations.length}`;
    const level = levels.length ? `${t("poz.")} ${levels.join(", ")}` : "";
    return [name, count, level].filter(Boolean).join(" · ");
};

const StatRows = ({ builds, rows, category, drifBuilds, compact, names }) => {
    const { t, locale } = useTranslation();
    return rows.map((row) => {
        const label = category && names ? names.getName(row.key, row.label) : row.label;
        return (
            <div className="build-comparison-row" key={row.key}>
                <span className="build-comparison-label" {...modifierCategoryAttrs(category)}>
                    {t(label)}
                </span>
                {row.values.map((value, index) => {
                    const sources =
                        drifBuilds?.[index]?.locationsByBonus.get(row.key)?.map((entry) => ({
                            id: entry.id,
                            text: formatDrifSource(entry, t, names, label),
                        })) || [];
                    const sourceText = sources.map((source) => source.text).join("; ");
                    const rank = row.bestIndexes.includes(index)
                        ? "best"
                        : row.worstIndexes.includes(index)
                          ? "worst"
                          : null;
                    const rankLabel = rank
                        ? t(rank === "best" ? "Najlepsza wartość" : "Najsłabsza wartość")
                        : null;
                    return (
                        <div
                            key={`${builds[index].id}-${row.key}`}
                            className={`build-comparison-stat-value${rank ? ` is-stat-${rank}` : ""}`}
                            title={rankLabel || undefined}
                        >
                            {rankLabel && <span className="sr-only">{rankLabel}: </span>}
                            <strong>{formatComparisonValue(value, locale)}</strong>
                            {sources.length ? (
                                <div
                                    className="build-comparison-drif-sources"
                                    title={sourceText}
                                    tabIndex={compact ? 0 : undefined}
                                >
                                    {sourceText}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
        );
    });
};

const StatPanel = ({ builds, sections, drifBuilds, compact, names }) => {
    const { t } = useTranslation();
    const columnHeader = (
        <div className="build-comparison-row build-comparison-header">
            <span>{t("Statystyka")}</span>
            {builds.map((build) => (
                <strong key={build.id} title={build.name}>
                    {build.name}
                </strong>
            ))}
        </div>
    );
    return (
        <>
            {!compact && columnHeader}
            {sections.length ? (
                sections.map((section) => (
                    <section
                        className="build-comparison-stat-section"
                        data-category={section.category?.toLowerCase()}
                        key={section.key}
                    >
                        <header>
                            {section.category ? (
                                <CategoryIcon kind="drif" category={section.category} />
                            ) : null}
                            <span>
                                <strong>{t(section.title)}</strong>
                                {!compact && section.description ? (
                                    <small>{t(section.description)}</small>
                                ) : null}
                            </span>
                            <em>{t(section.rows.length)}</em>
                        </header>
                        {compact && columnHeader}
                        {section.rows.length ? (
                            <StatRows
                                builds={builds}
                                rows={section.rows}
                                category={section.category}
                                drifBuilds={drifBuilds}
                                names={names}
                                compact={compact}
                            />
                        ) : (
                            <p className="build-comparison-category-empty">
                                {t("Brak danych w wybranym zakresie.")}
                            </p>
                        )}
                    </section>
                ))
            ) : (
                <p className="build-comparison-no-data">{t("Brak danych w wybranym zakresie.")}</p>
            )}
        </>
    );
};

/** Cross-build table for character, orb, and drif statistics. */
const StatComparisonTable = ({
    builds,
    sections,
    comparisonStyle,
    drifBuilds,
    names,
    compact = false,
}) => {
    const visibleSections = sections.filter((section) => compact || section.rows.length);

    return (
        <div
            className={`build-comparison-table custom-scrollbar${compact ? " is-compact" : ""}`}
            data-build-count={builds.length}
            style={comparisonStyle}
            tabIndex={compact ? undefined : 0}
        >
            {compact ? (
                <div className="build-comparison-compact-panels">
                    {visibleSections.map((section) => (
                        <div className="build-comparison-compact-panel" key={section.key}>
                            <StatPanel
                                builds={builds}
                                sections={[section]}
                                drifBuilds={drifBuilds}
                                names={names}
                                compact
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <StatPanel
                    builds={builds}
                    sections={visibleSections}
                    drifBuilds={drifBuilds}
                    names={names}
                    compact={false}
                />
            )}
        </div>
    );
};

export default StatComparisonTable;
