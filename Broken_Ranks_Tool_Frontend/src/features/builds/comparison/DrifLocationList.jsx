import { useTranslation } from "../../../shared/i18n/useTranslation";
import { SLOTS } from "../../../shared/domain/equipment/equipmentSlots";

const slotLabels = new Map(SLOTS.map((slot) => [slot.key, slot.label]));

const DrifLocationList = ({ locations, compact = false }) => {
    const { t } = useTranslation();
    return (
        <ul className={`build-drif-location-list${compact ? " is-compact" : ""}`}>
            {locations.map((location) => {
                const slot = t(slotLabels.get(location.slotKey) || location.slotKey);
                const item =
                    location.itemName || (location.itemId != null ? `#${location.itemId}` : null);
                return (
                    <li key={`${location.slotKey}:${location.index}`}>
                        <b>{item || slot}</b>
                        {item && <span> · {slot}</span>}
                        {location.level != null && (
                            <span>
                                {" "}
                                · {t(compact ? "poz." : "Poziom")} {location.level}
                            </span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
};

export default DrifLocationList;
