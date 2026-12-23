import { findCatalogTemplate } from "../../shared/domain/equipment/catalogLookup";
import { useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { SLOTS } from "../../shared/domain/equipment/equipmentSlots";
import { normalizeRequiredItems } from "./progressionProject";

export default function ProgressionRequiredItems({ project, update, data }) {
    const { t } = useTranslation();
    const [failure, setFailure] = useState(null);
    const error = failure?.project === project ? failure.message : null;
    const [slot, setSlot] = useState("helmet");
    const [level, setLevel] = useState("80");
    const [itemId, setItemId] = useState("");
    const definition = SLOTS.find((entry) => entry.key === slot);
    const categories = Array.isArray(definition.cat) ? definition.cat : [definition.cat];
    const required = project.requiredItems || [];
    return (
        <details className="progression-required">
            <summary>
                {t("Obowiązkowe przedmioty pośrednie")}{" "}
                {required.length > 0 && (
                    <span className="progression-option-count">{required.length}</span>
                )}
            </summary>
            <p>{t("Dodaj przedmiot, który chcesz zachować w planie na określonym poziomie.")}</p>
            <ul>
                {required.map((entry, index) => (
                    <li key={`${entry.slot}:${entry.characterLevel}`}>
                        {entry.characterLevel} ·{" "}
                        {t(SLOTS.find((slot) => slot.key === entry.slot)?.label || entry.slot)} ·{" "}
                        {findCatalogTemplate(data.items, entry.itemId)?.name}
                        <button
                            type="button"
                            onClick={() =>
                                update((previous) => ({
                                    ...previous,
                                    requiredItems: required.filter(
                                        (_, position) => position !== index
                                    ),
                                }))
                            }
                        >
                            {t("Usuń etap obowiązkowy")}
                        </button>
                    </li>
                ))}
            </ul>
            <form
                className="progression-controls"
                onSubmit={(event) => {
                    event.preventDefault();
                    setFailure(null);
                    try {
                        const requiredItems = normalizeRequiredItems(
                            [
                                ...required,
                                { slot, characterLevel: Number(level), itemId: Number(itemId) },
                            ],
                            data,
                            project.startingPoint?.characterLevel ?? 1,
                            project.target?.characterLevel ?? 140,
                            project.resSlots
                        );
                        update((previous) => ({ ...previous, requiredItems }));
                    } catch (error) {
                        setFailure({ project, message: error.message });
                    }
                }}
            >
                <label>
                    {t("Slot etapu")}
                    <select
                        value={slot}
                        onChange={(event) => {
                            setSlot(event.target.value);
                            setItemId("");
                        }}
                    >
                        {SLOTS.map((slot) => (
                            <option key={slot.key} value={slot.key}>
                                {t(slot.label)}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    {t("Poziom etapu")}
                    <input
                        type="number"
                        min="1"
                        max="140"
                        required
                        step="1"
                        value={level}
                        onChange={(event) => setLevel(event.target.value)}
                    />
                </label>
                <label>
                    {t("Przedmiot etapu")}
                    <select
                        value={itemId}
                        required
                        onChange={(event) => setItemId(event.target.value)}
                    >
                        <option value="">{t("Wybierz przedmiot")}</option>
                        {data.items
                            .filter((item) => categories.includes(item.category))
                            .map((item) => (
                                <option value={item.id} key={item.id}>
                                    {item.name}
                                </option>
                            ))}
                    </select>
                </label>
                <button type="submit" disabled={required.length >= 24}>
                    {t("Dodaj etap obowiązkowy")}
                </button>
            </form>
            {error && (
                <p role="alert" className="progression-error">
                    {t(error)}
                </p>
            )}
        </details>
    );
}
