import { useLayoutEffect, useRef, useState } from "react";
import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { formatComparisonValue } from "./comparisonValues";

const formatDrifSource = (entry, t) => {
    const levels = [
        ...new Set(
            entry.locations.map((location) => location.level).filter((level) => level != null)
        ),
    ].sort((a, b) => a - b);
    const count = entry.locations.length > 1 ? ` ×${entry.locations.length}` : "";
    const level = levels.length ? ` · ${t("poz.")} ${levels.join(", ")}` : "";
    return `${entry.name}${count}${level}`;
};

// Keep category order while balancing the number of rows across the panels.
const splitSections = (sections, capacity) => {
    const total = sections.reduce((sum, section) => sum + section.rows.length, 0);
    if (!total) return [];
    const count = Math.min(capacity, total);
    const panels = Array.from({ length: count }, () => []);
    let rowIndex = 0;
    sections.forEach((section) => {
        let segment;
        let lastPanel = -1;
        section.rows.forEach((row) => {
            const panel = Math.floor((rowIndex * count) / total);
            if (panel !== lastPanel) {
                segment = { ...section, rows: [] };
                panels[panel].push(segment);
                lastPanel = panel;
            }
            segment.rows.push(row);
            rowIndex += 1;
        });
    });
    return panels;
};

const StatRows = ({ builds, rows, category, drifBuilds, compact }) => {
    const { t, locale } = useTranslation();
    return rows.map((row) => (
        <div className="build-comparison-row" key={row.key}>
            <span className="build-comparison-label" {...modifierCategoryAttrs(category)}>
                {t(row.label)}
            </span>
            {row.values.map((value, index) => {
                const sources =
                    drifBuilds?.[index]?.locationsByBonus.get(row.key)?.map((entry) => ({
                        id: entry.id,
                        text: formatDrifSource(entry, t),
                    })) || [];
                const sourceText = sources.map((source) => source.text).join("; ");
                return (
                    <div
                        key={`${builds[index].id}-${row.key}`}
                        className={`${row.differs ? "is-different" : ""} ${row.differs && row.highestIndexes.includes(index) ? "is-highest" : ""}`.trim()}
                    >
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
    ));
};

const StatPanel = ({ builds, sections, drifBuilds, compact }) => {
    const { t } = useTranslation();
    return (
        <>
            <div className="build-comparison-row build-comparison-header">
                <span>{t("Statystyka")}</span>
                {builds.map((build) => (
                    <strong key={build.id} title={build.name}>
                        {build.name}
                    </strong>
                ))}
            </div>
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
                        <StatRows
                            builds={builds}
                            rows={section.rows}
                            category={section.category}
                            drifBuilds={drifBuilds}
                            compact={compact}
                        />
                    </section>
                ))
            ) : (
                <p className="build-comparison-no-differences">
                    {t("Brak różnic w wybranym zakresie.")}
                </p>
            )}
        </>
    );
};

/** Cross-build table for character, orb, and drif statistics. */
const StatComparisonTable = ({
    builds,
    sections,
    onlyDifferences,
    comparisonStyle,
    drifBuilds,
    compact = false,
}) => {
    const tableRef = useRef(null);
    const [panelCapacity, setPanelCapacity] = useState(1);
    const [narrow, setNarrow] = useState(false);

    useLayoutEffect(() => {
        if (!compact || !tableRef.current) return undefined;
        const table = tableRef.current;
        const measure = () => {
            const width = table.clientWidth;
            if (!width) return;
            const minimumPanelWidth = 160 + builds.length * 80;
            const maximumPanels = width >= 1200 ? 3 : 2;
            setPanelCapacity(
                Math.min(
                    maximumPanels,
                    Math.max(1, Math.floor((width + 8) / (minimumPanelWidth + 8)))
                )
            );
            setNarrow(width < 110 + builds.length * 64);
        };
        measure();
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
        observer?.observe(table);
        window.addEventListener("resize", measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [compact, builds.length]);

    const visibleSections = sections
        .map((section) => ({
            ...section,
            rows: section.rows.filter((row) => !onlyDifferences || row.differs),
        }))
        .filter((section) => section.rows.length);
    const panels = compact ? splitSections(visibleSections, panelCapacity) : [];

    return (
        <div
            ref={tableRef}
            className={`build-comparison-table custom-scrollbar${compact ? " is-compact" : ""}${compact && narrow ? " is-narrow" : ""}`}
            style={comparisonStyle}
            tabIndex={compact ? undefined : 0}
        >
            {compact && panels.length ? (
                <div
                    className="build-comparison-compact-panels"
                    style={{ "--stat-panels": panels.length }}
                >
                    {panels.map((panel, index) => (
                        <div className="build-comparison-compact-panel" key={index}>
                            <StatPanel
                                builds={builds}
                                sections={panel}
                                drifBuilds={drifBuilds}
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
                    compact={compact}
                />
            )}
        </div>
    );
};

export default StatComparisonTable;
