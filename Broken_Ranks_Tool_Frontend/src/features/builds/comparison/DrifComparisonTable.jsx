import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_ORDER,
} from "../../../shared/domain/equipment/drifCategories";

// Sum copies of every drif template of the same size, separately for each build.
const getSizeRows = (entries, builds) => {
    const buildIndexes = new Map(builds.map((build, index) => [build.id, index]));
    const countsBySize = new Map();
    entries.forEach((entry) => {
        const size = DRIF_SIZE_ORDER.includes(entry.size) ? entry.size : "UNKNOWN";
        const counts = countsBySize.get(size) || builds.map(() => 0);
        entry.locationsByBuild.forEach(({ id, locations }) => {
            const index = buildIndexes.get(id);
            if (index != null) counts[index] += locations.length;
        });
        countsBySize.set(size, counts);
    });
    return [...DRIF_SIZE_ORDER, "UNKNOWN"]
        .filter((size) => countsBySize.get(size)?.some(Boolean))
        .map((size) => ({ size, counts: countsBySize.get(size) }));
};

const DrifSizeRow = ({ size, counts, builds, category, outside }) => {
    const { t } = useTranslation();
    return (
        <div className="build-comparison-row build-drif-size-row" data-size={size}>
            <span
                className="build-comparison-label build-drif-size-label"
                {...modifierCategoryAttrs(category)}
            >
                {size === "UNKNOWN" ? t("Nieznany rozmiar") : t(size.toLowerCase())}
            </span>
            {builds.map((build, index) => (
                <div key={build.id} className={outside && counts[index] ? "is-different" : ""}>
                    <strong>{`×${t(counts[index])}`}</strong>
                </div>
            ))}
        </div>
    );
};

/** Compare only size counts, grouped by drif category. */
const DrifComparisonTable = ({ builds, entries, comparisonStyle, emptyLabel, outside = false }) => {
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
                    const rows = getSizeRows(categoryEntries, builds);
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
                                <span>{t("Rozmiar")}</span>
                                {builds.map((build) => (
                                    <strong key={build.id} title={build.name}>
                                        {build.name}
                                    </strong>
                                ))}
                            </div>
                            {rows.length ? (
                                rows.map((row) => (
                                    <DrifSizeRow
                                        key={row.size}
                                        {...row}
                                        builds={builds}
                                        category={category}
                                        outside={outside}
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
