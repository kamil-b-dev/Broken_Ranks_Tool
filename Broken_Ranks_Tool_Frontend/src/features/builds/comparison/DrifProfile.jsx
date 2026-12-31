import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_LABELS,
    DRIF_SIZE_ORDER,
} from "../../../shared/domain/equipment/drifCategories";
import { CATEGORY_DESCRIPTIONS, formatAverage } from "./comparisonPresentation";

const DrifProfile = ({ builds, comparisonStyle }) => {
    const { t, locale } = useTranslation();
    return (
        <section className="build-drif-profile">
            <div className="build-drif-profile-grid" style={comparisonStyle}>
                <strong className="build-drif-profile-title">{t("Profil drifów")}</strong>
                {builds.map((build) => (
                    <strong key={build.id} title={build.name}>
                        {build.name}
                        <small>
                            {t(build.total)}
                            {t(" drifów · śr. poz. ")}
                            {formatAverage(build.averageLevel, locale)}
                        </small>
                    </strong>
                ))}
                {DRIF_CATEGORY_ORDER.map((category) => (
                    <div className="build-drif-profile-row" key={category}>
                        <span
                            className="build-drif-profile-label"
                            title={t(CATEGORY_DESCRIPTIONS[category])}
                        >
                            <CategoryIcon kind="drif" category={category} />
                            <strong>{t(DRIF_CATEGORY_LABELS[category])}</strong>
                        </span>
                        {builds.map((build) => {
                            const summary = build.categories[category];
                            return (
                                <div key={build.id} data-category={category.toLowerCase()}>
                                    <strong>{t(summary.count)}</strong>
                                    <span>
                                        {t("śr. poz. ")}
                                        {formatAverage(summary.averageLevel, locale)}
                                    </span>
                                    <small>
                                        {DRIF_SIZE_ORDER.map((size) => (
                                            <i
                                                className={summary.sizes[size] ? "has-value" : ""}
                                                key={size}
                                                title={t(size)}
                                            >
                                                {t(DRIF_SIZE_LABELS[size])} {t(summary.sizes[size])}
                                            </i>
                                        ))}
                                    </small>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        </section>
    );
};

export default DrifProfile;
