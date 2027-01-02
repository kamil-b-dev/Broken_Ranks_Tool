import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { maximizeEquipmentStoneLevels } from "../../shared/api/equipmentApi";
import { findCatalogTemplate } from "../../shared/domain/equipment/catalogLookup";
import { equipmentRequestIdentity } from "../../shared/domain/equipment/equipmentRequestIdentity";
import { useTranslation } from "../../shared/i18n/useTranslation";

/** Turns structured server warnings into labels without duplicating upgrade rules. */
export const formatLevelWarnings = (warnings, slots, data, getDrifName) =>
    (warnings || []).flatMap(({ slot: key, insufficientCapacity, limited = [] }) => {
        const slot = slots?.[key];
        const item = findCatalogTemplate(data.items, slot?.itemId);
        if (!item || !slot) return [];
        if (insufficientCapacity)
            return [`${item.name}: brak pojemności nawet na poziom 1 wszystkich drifów.`];
        const labels = limited.map(({ index, level, maximum }) => {
            const drif = findCatalogTemplate(data.drifs, slot.drifIds?.[index]);
            const name =
                drif && (getDrifName?.(drif) || drif.name || drif.description || drif.bonusType);
            return `${name || "Drif"} (${level}/${maximum})`;
        });
        return labels.length ? [`${item.name}: ${labels.join(", ")}.`] : [];
    });

// A change to the other kind of stone does not invalidate this calculation.
const levelIdentity = (slots, kind) =>
    equipmentRequestIdentity({
        slots: Object.fromEntries(
            Object.entries(slots || {})
                .filter(([, slot]) => slot)
                .map(([key, slot]) => [
                    key,
                    {
                        itemId: slot.itemId,
                        itemStars: slot.itemStars,
                        ...(kind === "drifs"
                            ? { drifIds: slot.drifIds, drifLevels: slot.drifLevels }
                            : { orbIds: slot.orbIds, orbLevels: slot.orbLevels }),
                    },
                ])
        ),
    });

/** Applies server level patches only if the relevant equipment has not changed. */
export const useMaximizeStoneLevels = ({ slots, data, getDrifName, onSlotUpdate, onApplied }) => {
    const { t } = useTranslation();
    const [warnings, setWarnings] = useState([]);
    const pending = useRef({});
    const latestAction = useRef(null);
    const latest = useRef(slots);
    useLayoutEffect(() => {
        latest.current = slots;
    }, [slots]);
    useEffect(
        () => () => Object.values(pending.current).forEach((request) => request?.abort()),
        []
    );

    const maximize = useCallback(
        async (kind) => {
            pending.current[kind]?.abort();
            const controller = new AbortController();
            pending.current[kind] = controller;
            latestAction.current = controller;
            setWarnings([]);
            const fingerprint = levelIdentity(slots, kind);
            // Send only the catalog IDs and stars needed for this kind of stone.
            const idsKey = kind === "drifs" ? "drifIds" : "orbIds";
            const input = Object.fromEntries(
                Object.entries(slots || {})
                    .filter(([, slot]) => slot)
                    .map(([key, slot]) => [
                        key,
                        {
                            itemId: slot.itemId === "" ? null : slot.itemId,
                            itemStars: slot.itemStars,
                            [idsKey]: slot[idsKey]?.map((id) => (id === "" ? null : id)),
                        },
                    ])
            );
            try {
                const result = await maximizeEquipmentStoneLevels(
                    { kind: kind.toUpperCase(), slots: input },
                    { signal: controller.signal }
                );
                if (controller.signal.aborted) return;
                if (fingerprint !== levelIdentity(latest.current, kind)) {
                    if (latestAction.current === controller)
                        setWarnings([t("Ekwipunek zmienił się. Spróbuj ponownie.")]);
                    return;
                }
                Object.entries(result.updates || {}).forEach(([key, patch]) => {
                    // Merge in the state updater so concurrent orb and drif results cannot overwrite each other.
                    onSlotUpdate(key, (current) => current && { ...current, ...patch });
                });
                if (latestAction.current === controller)
                    setWarnings(formatLevelWarnings(result.warnings, slots, data, getDrifName));
                onApplied?.();
            } catch {
                if (!controller.signal.aborted && latestAction.current === controller)
                    setWarnings([t("Nie udało się zmaksymalizować poziomów. Spróbuj ponownie.")]);
            } finally {
                if (pending.current[kind] === controller) delete pending.current[kind];
            }
        },
        [slots, data, getDrifName, onSlotUpdate, onApplied, t]
    );

    return { maximize, warnings };
};
