import { useTranslation } from "../../../shared/i18n/useTranslation";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_LABELS,
    DRIF_SIZE_ORDER,
} from "../../../shared/domain/equipment/drifCategories";
import { CATEGORY_DESCRIPTIONS, formatAverage } from "./comparisonPresentation";

const ProfileMetricLabels = () => {
    const { t } = useTranslation();
    return (
        <div className="build-drif-profile-metrics build-drif-profile-metric-labels">
            <span>{t("Liczba")}</span>
            <span>{t("Śr. poz.")}</span>
            <span>{t("Rozmiary")}</span>
        </div>
    );
};

const ProfileMetrics = ({ summary }) => {
    const { t, locale } = useTranslation();
    return (
        <div className="build-drif-profile-metrics">
            <strong title={t("Liczba drifów")}>{t(summary.count)}</strong>
            <span className="build-drif-profile-average">
                <small className="build-drif-profile-average-prefix">{t("śr. poz. ")}</small>
                {formatAverage(summary.averageLevel, locale)}
            </span>
            <div className="build-drif-profile-sizes">
                {DRIF_SIZE_ORDER.map((size) => (
                    <span
                        className={summary.sizes[size] ? "has-value" : ""}
                        key={size}
                        title={`${t(size.toLowerCase())}: ${t(summary.sizes[size])}`}
                    >
                        <small>{t(DRIF_SIZE_LABELS[size])}</small>
                        <b>{t(summary.sizes[size])}</b>
                    </span>
                ))}
            </div>
        </div>
    );
};

const DrifProfile = ({ builds, comparisonStyle }) => {
    const { t, locale } = useTranslation();
    return (
        <section className="build-drif-profile">
            <div className="build-drif-profile-grid" style={comparisonStyle}>
                <div className="build-drif-profile-title">{t("Profil drifów")}</div>
                {builds.map((build) => (
                    <div className="build-drif-profile-build-heading" key={build.id}>
                        <div className="build-drif-profile-build-title">
                            <strong title={build.name}>{build.name}</strong>
                            <small>
                                {t(build.total)}
                                {t(" drifów · śr. poz. ")}
                                {formatAverage(build.averageLevel, locale)}
                            </small>
                        </div>
                        <ProfileMetricLabels />
                    </div>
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
                        {builds.map((build) => (
                            <div
                                className="build-drif-profile-cell"
                                key={build.id}
                                data-category={category.toLowerCase()}
                            >
                                <ProfileMetrics summary={build.categories[category]} />
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </section>
    );
};

export default DrifProfile;
