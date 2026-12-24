import { modifierCategoryAttrs } from "../../../shared/ui/modifierPresentation";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useLayoutEffect, useRef } from "react";
import { useOptimizerLabelContext } from "../optimizerLabelContext";
import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
} from "../../../shared/domain/equipment/drifCategories";

export default function MobileBonusPicker({ model, onClose, openerRef }) {
    const { t } = useTranslation();

    const { getName } = useOptimizerLabelContext();
    const dialog = useRef(null);
    useLayoutEffect(() => {
        const element = dialog.current;
        const opener = openerRef?.current || document.activeElement;
        element.showModal();
        return () => {
            element.close();
            if (opener?.isConnected) opener.focus();
            queueMicrotask(() => {
                if (opener?.isConnected && !document.querySelector("dialog[open]")) opener.focus();
            });
        };
    }, [openerRef]);
    return (
        <dialog
            ref={dialog}
            className="mobile-bonus-picker"
            aria-labelledby="mobile-bonus-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    onClose();
                }
            }}
        >
            <header>
                <h2 id="mobile-bonus-title">{t("Dodaj cel")}</h2>
                <button type="button" onClick={onClose} aria-label={t("Zamknij wybór celu")}>
                    ✕
                </button>
            </header>
            <label className="mobile-field">
                {t("Szukaj bonusu")}
                <input
                    type="search"
                    value={model.searchQuery}
                    onChange={(event) => model.setSearchQuery(event.target.value)}
                />
            </label>
            <label className="mobile-field">
                {t("Kategoria")}
                <select
                    value={model.selectedCategory}
                    onChange={(event) => model.setSelectedCategory(event.target.value)}
                >
                    <option value="ALL">{t("Wszystkie")}</option>
                    {DRIF_CATEGORY_ORDER.map((key) => (
                        <option key={key} value={key}>
                            {t(model.drifCategories?.[key] || DRIF_CATEGORY_LABELS[key])}
                        </option>
                    ))}
                </select>
            </label>
            <div className="mobile-bonus-results">
                {model.availableBonuses.map((bonus) => (
                    <button
                        key={bonus.key}
                        type="button"
                        onClick={() => {
                            model.selectBonus(bonus);
                            onClose();
                        }}
                    >
                        <span {...modifierCategoryAttrs(bonus.categoryKey, bonus.key)}>
                            {t(getName(bonus.key, bonus.value))}
                        </span>
                        <span aria-hidden="true">＋</span>
                    </button>
                ))}
            </div>
            {!model.availableBonuses.length && (
                <p role="status">{t("Brak pasujących bonusów do dodania.")}</p>
            )}
        </dialog>
    );
}
