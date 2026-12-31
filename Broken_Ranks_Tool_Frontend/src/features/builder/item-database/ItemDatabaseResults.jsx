import { stoneModifierAttrs } from "../../../shared/ui/modifierPresentation";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useModifierNames } from "../../../shared/state/ModifierNamesContext";
import { memo, useMemo } from "react";

import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { getEquipmentIconClass, getRarityColor, getVariantLabel } from "./itemDatabasePresentation";

const detailsProps = (
    item,
    type,
    onHover,
    onLeave,
    tooltipId,
    activeDetailsKey,
    t,
    displayName
) => ({
    type: "button",
    "aria-label": t("Szczegóły: {0} {1}", [
        displayName || item.name || t(item.description || item.bonusType),
        t(item.size || item.tier || ""),
    ]).trim(),
    "aria-describedby": activeDetailsKey === `${type}:${item.id}` ? tooltipId : undefined,
    onFocus: (event) => onHover(event, item, type),
    onBlur: onLeave,
    onClick: (event) => onHover({ type: "focus", currentTarget: event.currentTarget }, item, type),
});

const ItemRow = memo(
    ({ item, category, onDragStart, onHover, onLeave, tooltipId, activeDetailsKey }) => {
        const { t } = useTranslation();
        return (
            <li
                draggable
                onDragStart={(event) => onDragStart(event, item, "items")}
                onMouseMove={(event) => onHover(event, item, "items")}
                onMouseLeave={onLeave}
                className="database-result-row p-1.5 transition-colors flex justify-between items-center group cursor-grab active:cursor-grabbing hover:bg-stone-900/50 border-b border-stone-800/50 optimizer-info-divider"
            >
                <div className="database-item-copy text-left">
                    <button
                        {...detailsProps(
                            item,
                            "items",
                            onHover,
                            onLeave,
                            tooltipId,
                            activeDetailsKey,
                            t
                        )}
                        className="truncate text-left focus-visible:outline-2 focus-visible:outline-amber-500"
                    >
                        <span className={`truncate font-serif ${getRarityColor(item.rarity)}`}>
                            {item.name || item.description || item.bonusType}
                        </span>
                    </button>
                    <small>{t(category)}</small>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {item.tier && (
                        <span className="text-[10px] text-stone-400 font-serif font-bold border border-stone-800/50 optimizer-info-divider px-1.5 py-0.5 bg-black">
                            {item.tier}
                        </span>
                    )}
                    <span className="text-stone-600 font-serif text-[11px] group-hover:text-stone-400 transition-colors w-10 text-right">
                        Lvl {item.reqLevel || "?"}
                    </span>
                </div>
            </li>
        );
    }
);

const VariantRow = memo(
    ({
        variants,
        type,
        bonusTranslations,
        onDragStart,
        onHover,
        onLeave,
        tooltipId,
        activeDetailsKey,
    }) => {
        const { t } = useTranslation();
        const baseItem = variants[0];
        const names = useModifierNames();
        const displayName = (item) =>
            type === "drifs" && names
                ? names.getDrifName(item, bonusTranslations[item.bonusType])
                : undefined;
        return (
            <li className="database-result-row database-variant-row p-1.5 flex justify-between items-center gap-2 hover:bg-stone-900/50 transition-colors border-b border-stone-800/50 optimizer-info-divider">
                <CategoryIcon
                    kind={type}
                    category={baseItem.category}
                    className={`database-bonus-icon database-bonus-icon-${type}`}
                    fallback={
                        <span
                            className={`database-bonus-icon database-bonus-icon-${type}`}
                            aria-hidden="true"
                        />
                    }
                />
                <button
                    {...detailsProps(
                        baseItem,
                        type,
                        onHover,
                        onLeave,
                        tooltipId,
                        activeDetailsKey,
                        t,
                        displayName(baseItem)
                    )}
                    className="truncate flex-1 cursor-help flex items-center gap-1.5"
                    onMouseMove={(event) => onHover(event, baseItem, type)}
                    onMouseLeave={onLeave}
                >
                    {type === "drifs" && names ? (
                        <span
                            {...stoneModifierAttrs(baseItem, type)}
                            className="font-serif font-bold"
                        >
                            {t(names.getDrifName(baseItem, bonusTranslations[baseItem.bonusType]))}
                        </span>
                    ) : (
                        <>
                            {baseItem.name && (
                                <span
                                    {...stoneModifierAttrs(baseItem, type)}
                                    className="font-serif font-bold"
                                >
                                    {baseItem.name}
                                </span>
                            )}
                            <span
                                className="text-stone-400 font-serif text-xs"
                                {...stoneModifierAttrs(baseItem, type)}
                            >
                                {t(
                                    bonusTranslations[baseItem.bonusType] ||
                                        baseItem.bonusType ||
                                        ""
                                )}
                            </span>
                        </>
                    )}
                </button>
                <div className="flex gap-1 shrink-0">
                    {variants.map((variant) => (
                        <button
                            key={variant.id}
                            {...detailsProps(
                                variant,
                                type,
                                onHover,
                                onLeave,
                                tooltipId,
                                activeDetailsKey,
                                t,
                                displayName(variant)
                            )}
                            draggable
                            onDragStart={(event) => onDragStart(event, variant, type)}
                            onMouseMove={(event) => onHover(event, variant, type)}
                            onMouseLeave={onLeave}
                            className={`w-7 h-7 flex items-center justify-center font-serif text-[12px] font-bold cursor-grab active:cursor-grabbing transition-colors shadow-inner border ${type === "orbs" ? "bg-black text-rose-700 builder-accent-text border-rose-900/50 builder-accent-frame hover:bg-rose-950/40 builder-accent-surface hover:text-red-500 optimizer-lock-text hover:border-rose-700 " : "bg-black text-orange-600 border-orange-900/50 hover:bg-amber-950/30 hover:text-amber-500 hover:border-orange-500"}`}
                            title={t(variant.size || variant.tier)}
                        >
                            {getVariantLabel(variant)}
                        </button>
                    ))}
                </div>
            </li>
        );
    }
);

const ItemDatabaseResults = ({
    groups,
    activeTab,
    bonusTranslations,
    onDragStart,
    onHover,
    onLeave,
    onClearFilters,
    tooltipId,
    activeDetailsKey,
}) => {
    const { t } = useTranslation();

    const sortedGroups = useMemo(() => Object.entries(groups).sort(), [groups]);
    return (
        <div className="database-results min-h-0 flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
            {sortedGroups.map(([category, entries]) => (
                <div key={category}>
                    <h4 className="database-category-heading text-stone-500 font-serif font-bold mb-2 text-xs uppercase tracking-[0.2em]">
                        <span
                            className={`database-category-icon equipment-slot-icon equipment-slot-icon-${activeTab === "items" ? getEquipmentIconClass(category) : "ring1"}`}
                            aria-hidden="true"
                        />
                        {t(category)}
                    </h4>
                    <ul className="text-sm space-y-1 pl-2 border-l border-stone-800 optimizer-info-divider">
                        {entries.map((entry, index) =>
                            activeTab === "items" ? (
                                <ItemRow
                                    key={entry.id}
                                    item={entry}
                                    category={category}
                                    onDragStart={onDragStart}
                                    onHover={onHover}
                                    onLeave={onLeave}
                                    tooltipId={tooltipId}
                                    activeDetailsKey={
                                        activeDetailsKey === `items:${entry.id}`
                                            ? activeDetailsKey
                                            : null
                                    }
                                />
                            ) : (
                                <VariantRow
                                    key={entry[0]?.id || index}
                                    variants={entry}
                                    type={activeTab}
                                    bonusTranslations={bonusTranslations}
                                    onDragStart={onDragStart}
                                    onHover={onHover}
                                    onLeave={onLeave}
                                    tooltipId={tooltipId}
                                    activeDetailsKey={
                                        entry.some(
                                            (variant) =>
                                                activeDetailsKey === `${activeTab}:${variant.id}`
                                        )
                                            ? activeDetailsKey
                                            : null
                                    }
                                />
                            )
                        )}
                    </ul>
                </div>
            ))}
            {Object.keys(groups).length === 0 && (
                <div className="text-center mt-10">
                    <p className="text-stone-600 font-serif italic text-sm mb-2">
                        {t("Brak wyników spełniających kryteria.")}
                    </p>
                    <button
                        type="button"
                        onClick={onClearFilters}
                        className="text-rose-800 builder-accent-text hover:text-rose-600 text-sm font-serif border border-stone-700 px-3 py-1 bg-black/60 shadow-inner"
                    >
                        {t("Zresetuj filtry")}
                    </button>
                </div>
            )}
        </div>
    );
};

export default memo(ItemDatabaseResults);
