import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_LABELS,
    DRIF_SIZE_ORDER,
} from "../../../shared/domain/equipment/drifCategories";

// Group by the selected name, keeping size counts separate for each build.
const getLabelRows = (entries, builds, nameMode) => {
    const buildIndexes = new Map(builds.map((build, index) => [build.id, index]));
    const rows = new Map();
    entries.forEach((entry) => {
        const label =
            nameMode === "DRIFS"
                ? entry.name || entry.bonusLabel || String(entry.id)
                : entry.bonusLabel || entry.name || String(entry.id);
        const key =
            nameMode === "DRIFS"
                ? `drif:${entry.bonusType || ""}:${entry.name || entry.id}`
                : entry.bonusType || entry.bonusLabel || entry.name || entry.id;
        const row = rows.get(key) || {
            key,
            label,
            counts: builds.map(() => new Map()),
        };
        const size = DRIF_SIZE_ORDER.includes(entry.size) ? entry.size : "UNKNOWN";
        entry.locationsByBuild.forEach(({ id, locations }) => {
            const index = buildIndexes.get(id);
            if (index == null || !locations.length) return;
            const counts = row.counts[index];
            counts.set(size, (counts.get(size) || 0) + locations.length);
        });
        rows.set(key, row);
    });
    return [...rows.values()].sort((left, right) => left.label.localeCompare(right.label, "pl"));
};

const SizeBreakdown = ({ counts }) => {
    const { t } = useTranslation();
    const sizes = [...DRIF_SIZE_ORDER, "UNKNOWN"].filter((size) => counts.has(size));
    return (
        <span className="build-drif-size-breakdown">
            {sizes.length
                ? sizes.map((size) => (
                      <span key={size} title={size === "UNKNOWN" ? t("Nieznany rozmiar") : t(size)}>
                          {size === "UNKNOWN" ? "?" : t(DRIF_SIZE_LABELS[size])} ×
                          {t(counts.get(size))}
                      </span>
                  ))
                : "×0"}
        </span>
    );
};

const DrifModifierRow = ({ row, builds, category, outside, nameMode }) => {
    const { t } = useTranslation();
    return (
        <div className="build-comparison-row build-drif-modifier-row" data-modifier={row.key}>
            <span
                className="build-comparison-label build-drif-modifier-label"
                {...modifierCategoryAttrs(category)}
            >
                <span>{nameMode === "DRIFS" ? row.label : t(row.label)}</span>
            </span>
            {builds.map((build, index) => (
                <div
                    key={build.id}
                    className={outside && row.counts[index].size ? "is-different" : ""}
                >
                    <SizeBreakdown counts={row.counts[index]} />
                </div>
            ))}
        </div>
    );
};

/** Compare the selected names and size breakdowns, grouped by drif category. */
const DrifComparisonTable = ({
    builds,
    entries,
    comparisonStyle,
    emptyLabel,
    outside = false,
    nameMode = "MODIFIERS",
}) => {
    const { t } = useTranslation();
    if (!entries.length) return <p className="build-drif-empty">{t(emptyLabel)}</p>;
    const categories = [
        ...DRIF_CATEGORY_ORDER,
        ...(entries.some((entry) => !DRIF_CATEGORY_ORDER.includes(entry.category)) ? [""] : []),
    ];
    return (
        <div
            className="build-comparison-table is-compact build-drif-composition-table"
            data-build-count={builds.length}
            style={comparisonStyle}
        >
            <div className="build-comparison-compact-panels">
                {categories.map((category) => {
                    const categoryEntries = entries.filter(
                        (entry) =>
                            (DRIF_CATEGORY_ORDER.includes(entry.category) ? entry.category : "") ===
                            category
                    );
                    const rows = getLabelRows(categoryEntries, builds, nameMode);
                    return (
                        <section
                            className="build-comparison-compact-panel build-comparison-stat-section"
                            data-category={category.toLowerCase()}
                            key={category || "other"}
                        >
                            <header>
                                {category && <CategoryIcon kind="drif" category={category} />}
                                <span>
                                    <strong>
                                        {t(category ? DRIF_CATEGORY_LABELS[category] : "Pozostałe")}
                                    </strong>
                                </span>
                            </header>
                            <div className="build-comparison-row build-comparison-header">
                                <span>{t(nameMode === "DRIFS" ? "Drif" : "Mod")}</span>
                                {builds.map((build) => (
                                    <strong key={build.id} title={build.name}>
                                        {build.name}
                                    </strong>
                                ))}
                            </div>
                            {rows.length ? (
                                rows.map((row) => (
                                    <DrifModifierRow
                                        key={row.key}
                                        row={row}
                                        builds={builds}
                                        category={category}
                                        outside={outside}
                                        nameMode={nameMode}
                                    />
                                ))
                            ) : (
                                <p className="build-comparison-category-empty">{t("Brak")}</p>
                            )}
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

export default DrifComparisonTable;
