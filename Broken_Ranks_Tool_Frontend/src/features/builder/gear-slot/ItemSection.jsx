import { useTranslation } from "../../../shared/i18n/useTranslation";
import { getRarityColor, getStarColor } from "./gearSlotPresentation";
import { useRef, useState } from "react";
import MobileItemPicker from "../mobile/MobileItemPicker";

/**
 * Renders item selection, upgrade level, and drag-and-drop behavior for a slot.
 * @param {object} props Component properties.
 * @param {string} props.label User-facing slot label.
 * @param {Array<object>} props.items Items available for the slot.
 * @param {object|undefined} props.fullSelectedItem Currently selected item.
 * @param {string|null} props.dragOverZone Active drag-and-drop zone.
 * @param {Function} props.handleDragOver Drag-over event handler.
 * @param {Function} props.handleDragLeave Drag-leave event handler.
 * @param {Function} props.handleDrop Drop event handler.
 * @param {object} props.hookData State and actions returned by `useGearSlot`.
 * @returns {JSX.Element} The item section.
 */
const ItemSection = ({
    slotKey,
    label,
    items,
    fullSelectedItem,
    dragOverZone,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    hookData,
    allowEmptyItem = true,
    previewContext,
}) => {
    const { t } = useTranslation();

    const {
        selectedItem,
        setSelectedItem,
        itemStars,
        setItemStars,
        setBuiltInLvls,
        hoverStars,
        setHoverStars,
        setOrbSlots,
        setSelectedDrifs,
        setDrifTypes,
        setDrifLevels,
    } = hookData;

    const [pickerOpen, setPickerOpen] = useState(false);
    const opener = useRef(null);
    const chooseItem = (value) => {
        setSelectedItem(value);
        setItemStars(1);
        setBuiltInLvls([1, 1]);
        setHoverStars(0);
        setOrbSlots({
            orb1: { id: "", level: "", type: "" },
            orb2: { id: "", level: "", type: "" },
        });
        setSelectedDrifs([]);
        setDrifTypes({});
        setDrifLevels({});
    };
    return (
        <div
            className={`${hookData.isDropEligible?.("item") ? "equipment-drop-eligible" : ""} w-full flex flex-col gap-1.5 p-2 bg-black/60 border transition-colors shadow-[inset_0_0_10px_rgba(0,0,0,1)] ${dragOverZone === "item" ? "border-amber-700/50 bg-amber-900/10" : "border-rose-900/70 builder-accent-frame"}`}
            onDragOver={(e) => handleDragOver(e, "item")}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, "item")}
        >
            <div className="gear-item-preview">
                <span
                    className={`gear-item-preview-icon equipment-slot-icon equipment-slot-icon-${slotKey}`}
                    aria-hidden="true"
                />
                <div>
                    <span className="text-[10px] font-serif font-bold text-stone-600 uppercase tracking-[0.18em]">
                        {t("Przedmiot")}
                    </span>
                    <strong>{fullSelectedItem?.name || label}</strong>
                    <small>
                        {t(
                            fullSelectedItem
                                ? `${fullSelectedItem.tier || ""} · poziom ${fullSelectedItem.reqLevel || "?"}`
                                : "Brak wybranego przedmiotu"
                        )}
                    </small>
                </div>
            </div>
            {previewContext && (
                <button
                    ref={opener}
                    className="builder-picker-open"
                    type="button"
                    onClick={() => setPickerOpen(true)}
                >
                    {t("Szukaj i porównaj przedmioty")}
                </button>
            )}
            {pickerOpen && (
                <MobileItemPicker
                    openerRef={opener}
                    currentItem={fullSelectedItem}
                    previewContext={previewContext}
                    items={items}
                    slotLabel={label}
                    onClose={() => setPickerOpen(false)}
                    onSelect={(item) => {
                        chooseItem(String(item.id));
                        setPickerOpen(false);
                    }}
                />
            )}
            <select
                value={selectedItem}
                aria-label={t("Wybierz przedmiot dla slotu {0}", [t(label)])}
                onChange={(event) => chooseItem(event.target.value)}
                className={`w-full bg-black/80 text-xs font-serif border border-rose-900/70 builder-accent-frame focus:border-rose-500 builder-accent-frame p-1.5 outline-hidden text-center cursor-pointer shadow-inner ${fullSelectedItem ? getRarityColor(fullSelectedItem.rarity) : "text-stone-300"}`}
            >
                <option value="" className="text-stone-600" disabled={!allowEmptyItem}>
                    -- {t(label)} --
                </option>
                {items.map((i) => (
                    <option
                        key={i.id}
                        value={i.id}
                        className={`bg-stone-950 ${getRarityColor(i.rarity)}`}
                    >
                        {i.name} {t(i.tier ? i.tier : "")}
                    </option>
                ))}
            </select>

            <div
                className={`flex justify-center gap-1 bg-stone-950 p-1 border border-rose-900/70 builder-accent-frame shadow-inner transition-opacity ${!selectedItem ? "opacity-30 pointer-events-none" : "opacity-100"}`}
            >
                {[...Array(9)].map((_, i) => {
                    const starValue = i + 1;
                    const isFilled = starValue <= (hoverStars || itemStars);
                    return (
                        <button
                            key={starValue}
                            type="button"
                            disabled={!selectedItem}
                            aria-label={t("Ustaw {0} gwiazdek: {1}", [t(starValue), t(label)])}
                            aria-pressed={itemStars === starValue}
                            className={`cursor-pointer border-0 bg-transparent p-0 text-lg leading-none transition-all duration-150 transform hover:scale-125 drop-shadow-[0_1px_1px_rgba(0,0,0,1)] ${getStarColor(starValue, isFilled)}`}
                            onMouseEnter={() => setHoverStars(starValue)}
                            onMouseLeave={() => setHoverStars(0)}
                            onFocus={() => setHoverStars(starValue)}
                            onBlur={() => setHoverStars(0)}
                            onClick={() => setItemStars(starValue)}
                            title={t("Wzmocnienie: {0}★", [t(starValue)])}
                        >
                            ★
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default ItemSection;
