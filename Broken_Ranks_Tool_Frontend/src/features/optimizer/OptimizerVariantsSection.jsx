import { modifierCategoryAttrs } from "../../shared/ui/modifierPresentation";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { useOptimizerLabelContext } from "./optimizerLabelContext";

const formatNumber = (value, locale) =>
    Number(value).toLocaleString(locale, { maximumFractionDigits: 2 });

const actionCountLabel = (count) =>
    Number(count) === 1
        ? "działanie"
        : Number(count) % 10 >= 2 &&
            Number(count) % 10 <= 4 &&
            !(Number(count) % 100 >= 12 && Number(count) % 100 <= 14)
          ? "działania"
          : "działań";

/** Presents alternative optimization setups and delegates selection to the workflow owner. */
const OptimizerVariantsSection = ({
    variants,
    activeIndex,
    onSelect,
    onApply,
    advisory = false,
    preview,
    review,
    applyDisabled = false,
}) => {
    const { t, locale } = useTranslation();

    const { formatText, getCategory } = useOptimizerLabelContext();
    // A recommendation with no alternatives still exposes its goal evaluation.
    // Avoid an empty proposal selector.
    if (!variants?.length) return advisory ? review || null : null;
    return (
        <section
            className={`optimizer-report-section optimizer-variants-section ${advisory ? "is-advisor" : ""}`}
        >
            <h5>{t(advisory ? "Propozycje doradcy" : "Warianty")}</h5>
            {variants?.length > 0 ? (
                <>
                    <div className="optimizer-variant-list">
                        {variants.map((variant, variantIndex) => (
                            <button
                                type="button"
                                key={`${variant.bonusName}-${variantIndex}`}
                                aria-pressed={activeIndex === variantIndex}
                                onClick={() => onSelect(variant, variantIndex)}
                                className={`optimizer-variant-card ${activeIndex === variantIndex ? "is-active" : ""}`}
                            >
                                <span className="optimizer-variant-radio" aria-hidden="true" />
                                <span className="optimizer-variant-copy">
                                    <strong
                                        {...modifierCategoryAttrs(
                                            advisory || !variant.main
                                                ? getCategory?.(variant.bonusName)
                                                : undefined
                                        )}
                                    >
                                        {t(
                                            advisory
                                                ? formatText(variant.bonusName)
                                                : variant.main
                                                  ? "Wynik główny"
                                                  : formatText(variant.bonusName)
                                        )}
                                    </strong>
                                    {(advisory || !variant.main) && (
                                        <small>
                                            {t(
                                                advisory
                                                    ? `${formatNumber(variant.finalValue, locale)}% → ${formatNumber(variant.variantValue, locale)}% · poprawa +${formatNumber(variant.advisorGain ?? variant.gain, locale)} p.p.`
                                                    : `Zysk +${formatNumber(variant.gain, locale)} · strata ${formatNumber(variant.totalLoss, locale)}`
                                            )}
                                        </small>
                                    )}
                                </span>
                                <span className="optimizer-variant-score">
                                    {advisory ? (
                                        <strong>
                                            {t(variant.changeCount)}{" "}
                                            {t(actionCountLabel(variant.changeCount))}
                                        </strong>
                                    ) : variant.main ? (
                                        <strong>
                                            {t(activeIndex === variantIndex ? "Wybrany" : "Główny")}
                                        </strong>
                                    ) : (
                                        <>
                                            <strong>
                                                {formatNumber(variant.finalValue, locale)}% →
                                                {t(" ")}
                                                {formatNumber(variant.variantValue, locale)}%
                                            </strong>
                                            <small>
                                                {t(variant.changeCount)}
                                                {t(" zmiany")}
                                            </small>
                                        </>
                                    )}
                                </span>
                            </button>
                        ))}
                    </div>
                    {preview}
                    {review}
                    {onApply && (
                        <button
                            type="button"
                            className="optimizer-apply-variant"
                            disabled={applyDisabled}
                            onClick={() => onApply(variants[activeIndex], activeIndex)}
                        >
                            {t("Zastosuj wybrany wariant")}
                        </button>
                    )}
                </>
            ) : null}
        </section>
    );
};

export default OptimizerVariantsSection;
