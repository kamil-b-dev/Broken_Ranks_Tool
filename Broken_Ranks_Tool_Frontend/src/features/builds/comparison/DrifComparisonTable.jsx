import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_LABELS,
    DRIF_SIZE_ORDER,
} from "../../../shared/domain/equipment/drifCategories";
import DrifLocationList from "./DrifLocationList";

const DrifRow = ({ entry, builds, outside }) => {
    const { t } = useTranslation();
    return (
        <div className="build-comparison-row build-drif-table-row">
            <span
                className="build-comparison-label build-drif-table-label"
                {...modifierCategoryAttrs(entry.category)}
            >
                <span>{entry.name}</span>
                <small>
                    {entry.bonusLabel && entry.bonusLabel !== entry.name ? t(entry.bonusLabel) : ""}
                    {entry.size && (
                        <i title={t(entry.size)}>{t(DRIF_SIZE_LABELS[entry.size] || "?")}</i>
                    )}
                </small>
            </span>
            {builds.map((build) => {
                const locations =
                    entry.locationsByBuild.find((source) => source.id === build.id)?.locations ||
                    [];
                return (
                    <div
                        key={build.id}
                        className={outside && locations.length ? "is-different" : ""}
                    >
                        {locations.length ? (
                            <>
                                <strong>{`×${t(locations.length)}`}</strong>
                                <DrifLocationList locations={locations} compact />
                            </>
                        ) : (
                            <strong>–</strong>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

/** Align drif templates and their item locations across the compared builds. */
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
                    const rows = entries
                        .filter(
                            (entry) =>
                                (DRIF_CATEGORY_ORDER.includes(entry.category)
                                    ? entry.category
                                    : "") === category
                        )
                        .sort(
                            (left, right) =>
                                DRIF_SIZE_ORDER.indexOf(left.size) -
                                    DRIF_SIZE_ORDER.indexOf(right.size) ||
                                left.name.localeCompare(right.name, "pl")
                        );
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
                                <em>{t(rows.length)}</em>
                            </header>
                            <div className="build-comparison-row build-comparison-header">
                                <span>{t("Drif")}</span>
                                {builds.map((build) => (
                                    <strong key={build.id} title={build.name}>
                                        {build.name}
                                    </strong>
                                ))}
                            </div>
                            {rows.length ? (
                                rows.map((entry) => (
                                    <DrifRow
                                        key={entry.id}
                                        entry={entry}
                                        builds={builds}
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
