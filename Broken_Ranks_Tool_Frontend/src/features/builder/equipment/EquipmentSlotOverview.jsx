import { stoneModifierAttrs } from "../../../shared/ui/modifierPresentation";
import { findCatalogTemplate } from "../../../shared/domain/equipment/catalogLookup";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useModifierNames } from "../../../shared/state/ModifierNamesContext";
import { useDraggedResource, setDraggedResource } from "../useDraggedResource";
import { useState } from "react";
import CategoryIcon from "../../../shared/ui/CategoryIcon";
import { DRIF_SIZE_LABELS } from "../../../shared/domain/equipment/drifCategories";
import "./equipment-slot-overview.css";

const getConfiguredDrifs = (slotData, drifs, bonusTranslations) =>
    (slotData?.drifIds || []).flatMap((id, index) => {
        if (!id) return [];
        const drif = findCatalogTemplate(drifs, id);
        if (!drif) return [];
        return [
            {
                ...drif,
                displayName:
                    drif.name ||
                    drif.description ||
                    bonusTranslations?.[drif.bonusType] ||
                    drif.bonusType,
                level: slotData?.drifLevels?.[index],
                position: index,
            },
        ];
    });

/**
 * Displays a compact, read-only summary used to select an equipment slot for editing.
 *
 * @param {object} props Component properties.
 * @param {string} props.slotKey Equipment slot identifier.
 * @param {string} props.label Slot display label.
 * @param {object|null} props.slotData Current slot request data.
 * @param {object|null} props.item Selected item template.
 * @param {boolean} props.active Whether this slot is currently edited.
 * @param {Function} props.onSelect Selects this slot for editing.
 * @param {Array<string|number>} props.acceptedItemIds Items accepted by this slot.
 * @param {Function} props.onItemDrop Applies a compatible dropped item.
 * @returns {JSX.Element} Equipment slot summary button.
 */
const EquipmentSlotOverview = ({
    slotKey,
    label,
    slotData,
    item,
    drifs = [],
    orbs = [],
    bonusTranslations = {},
    variant = "card",
    className = "",
    active,
    onSelect,
    acceptedItemIds = [],
    onItemDrop,
    getBackpackEquipWarning,
    disabled = false,
    draggable,
}) => {
    const { t } = useTranslation();
    const names = useModifierNames();

    const draggedResource = useDraggedResource();
    const eligible =
        draggedResource?.dragType === "items" &&
        (draggedResource.source === "backpack"
            ? Boolean(
                  getBackpackEquipWarning &&
                  !getBackpackEquipWarning(draggedResource.entryId, slotKey)
              )
            : acceptedItemIds.some((id) => String(id) === String(draggedResource.id)));
    const [dropTarget, setDropTarget] = useState(false);
    const stars = item ? Math.max(1, Math.min(9, Number(slotData?.itemStars) || 1)) : 0;
    const configuredOrbs = (slotData?.orbIds || []).flatMap((id, index) => {
        if (!id) return [];
        const orb = findCatalogTemplate(orbs, id);
        if (!orb) return [];
        return [
            {
                ...orb,
                displayName:
                    orb.name ||
                    orb.description ||
                    bonusTranslations[orb.bonusType] ||
                    orb.bonusType,
                level: slotData?.orbLevels?.[index] || 1,
                position: index,
            },
        ];
    });
    const configuredDrifs = getConfiguredDrifs(slotData, drifs, bonusTranslations);
    const handleDragOver = (event) => {
        if (draggedResource && !eligible) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = draggedResource?.source === "backpack" ? "move" : "copy";
        setDropTarget(true);
    };
    const handleDrop = (event) => {
        event.preventDefault();
        setDropTarget(false);
        setDraggedResource(null);
        try {
            const droppedItem = JSON.parse(event.dataTransfer.getData("application/json"));
            const accepted =
                droppedItem.source === "backpack"
                    ? Boolean(
                          getBackpackEquipWarning &&
                          !getBackpackEquipWarning(droppedItem.entryId, slotKey)
                      )
                    : acceptedItemIds.some((id) => String(id) === String(droppedItem.id));
            if (droppedItem.dragType !== "items" || !accepted) return;
            onSelect?.();
            onItemDrop?.(droppedItem);
        } catch {
            // Ignore malformed or unrelated drag payloads.
        }
    };

    return (
        <button
            type="button"
            disabled={disabled}
            draggable={draggable}
            onClick={onSelect}
            onDragOver={onItemDrop ? handleDragOver : undefined}
            onDragLeave={onItemDrop ? () => setDropTarget(false) : undefined}
            onDrop={onItemDrop ? handleDrop : undefined}
            aria-pressed={active}
            className={`${eligible ? "equipment-drop-eligible" : ""} equipment-slot-overview equipment-slot-overview-${variant} ${className} ${active ? "equipment-slot-overview-active" : ""} ${dropTarget ? "equipment-slot-overview-drop-target" : ""}`}
        >
            <span
                className={`equipment-slot-icon${slotKey ? ` equipment-slot-icon-${slotKey}` : ""}`}
                aria-hidden="true"
            />
            <span className="equipment-slot-overview-content">
                <span className="equipment-slot-overview-heading">
                    <span className="equipment-slot-overview-label">{t(label)}</span>
                    {item?.tier ? (
                        <small>
                            {t("Tier ")}
                            {t(item.tier)}
                        </small>
                    ) : null}
                </span>
                {item ? (
                    <>
                        <span className="equipment-slot-overview-item">{item.name}</span>
                        <span className="equipment-slot-overview-meta">
                            <span aria-label={t("{0} z 9 gwiazdek", [t(stars)])}>
                                {t("★".repeat(stars))}
                            </span>
                            {configuredOrbs.length ? (
                                <span
                                    className="equipment-slot-orb-list"
                                    aria-label={t("Umieszczone orby")}
                                >
                                    {configuredOrbs.map((orb, index) => (
                                        <span
                                            key={`${orb.id}-${index}`}
                                            className="equipment-slot-orb"
                                            data-stone-zone={`orb${orb.position + 1}`}
                                            title={t("{0} · {1} · poz. {2}", [
                                                t(orb.displayName),
                                                t(orb.size || "orb"),
                                                t(orb.level),
                                            ])}
                                            aria-label={t("{0}, {1}, poziom {2}", [
                                                t(orb.displayName),
                                                t(orb.size || "orb"),
                                                t(orb.level),
                                            ])}
                                        >
                                            <CategoryIcon
                                                kind="orb"
                                                category={orb.category}
                                                className="equipment-slot-orb-icon"
                                                fallback={<span aria-hidden="true">◇</span>}
                                            />
                                            <span {...stoneModifierAttrs(orb, "orb")}>
                                                {t(orb.displayName)}
                                            </span>
                                            <small>{t(orb.level)}</small>
                                        </span>
                                    ))}
                                </span>
                            ) : null}
                        </span>
                        {configuredDrifs.length ? (
                            <span
                                className="equipment-slot-drif-list"
                                aria-label={t("Umieszczone drify")}
                            >
                                {configuredDrifs.map((drif, index) => {
                                    const displayName =
                                        names?.getDrifName(drif, drif.displayName) ||
                                        drif.displayName;
                                    const size = DRIF_SIZE_LABELS[drif.size?.toUpperCase()] || "D";
                                    const level = drif.level ? ` · poz. ${drif.level}` : "";
                                    return (
                                        <span
                                            key={`${drif.id}-${index}`}
                                            className="equipment-slot-drif"
                                            data-stone-zone={`drif-${drif.position}`}
                                            data-category={drif.category?.toLowerCase()}
                                            title={t("{0} · {1}{2}", [
                                                t(displayName),
                                                t(drif.size || "drif"),
                                                t(level),
                                            ])}
                                        >
                                            <CategoryIcon
                                                kind="drif"
                                                category={drif.category}
                                                className="equipment-slot-drif-category-icon"
                                            />
                                            <i aria-hidden="true">{t(size)}</i>
                                            <span {...stoneModifierAttrs(drif)}>
                                                {t(displayName)}
                                            </span>
                                            {drif.level ? <small>{t(drif.level)}</small> : null}
                                        </span>
                                    );
                                })}
                            </span>
                        ) : null}
                    </>
                ) : (
                    <span className="equipment-slot-overview-empty">{t("Wybierz przedmiot")}</span>
                )}
            </span>
        </button>
    );
};

export default EquipmentSlotOverview;
