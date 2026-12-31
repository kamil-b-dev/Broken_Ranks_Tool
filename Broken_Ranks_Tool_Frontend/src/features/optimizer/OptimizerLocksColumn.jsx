import { useMemo, useState } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { SLOTS } from "../../shared/domain/equipment/equipmentSlots";
import HelpHint from "../help/HelpHint";
import OptimizerLockButton, { OptimizerLockGlyph } from "./OptimizerLockButton";
import OptimizerLockDrif from "./OptimizerLockDrif";
import OptimizerLockTables from "./OptimizerLockTables";

const hasIdentifier = (id) => id !== undefined && id !== null && id !== "";

/** Presents equipment and drif locks used as immutable optimizer input. */
const OptimizerLocksColumn = ({
    active,
    slots,
    items,
    drifs,
    lockedSlots,
    lockedDrifs,
    onToggleSlot,
    onToggleDrif,
    exclusions,
    compactHeading = false,
    layout = "expandable",
}) => {
    const { t } = useTranslation();
    const tableLayout = layout === "table";
    const equippedSlots = useMemo(
        () =>
            SLOTS.map((slot) => {
                const slotData = slots?.[slot.key];
                const item = slotData?.itemId
                    ? items.find((candidate) => String(candidate.id) === String(slotData.itemId))
                    : null;
                return { slot, slotData, item };
            }),
        [items, slots]
    );

    const [showExclusions, setShowExclusions] = useState(false);
    const exclusionsActive = Boolean(exclusions) && showExclusions;
    // Keep saved locks and unknown item IDs visible even if the catalog is incomplete.
    const visibleSlots = equippedSlots.filter(({ slot, slotData, item }) =>
        Boolean(
            item ||
            hasIdentifier(slotData?.itemId) ||
            slotData?.drifIds?.some(hasIdentifier) ||
            lockedSlots?.includes(slot.key) ||
            lockedDrifs?.[slot.key]?.length
        )
    );
    const [expandedSlot, setExpandedSlot] = useState(
        () =>
            visibleSlots.find(
                ({ item, slotData }) => item && slotData?.drifIds?.some(hasIdentifier)
            )?.slot.key || null
    );

    return (
        <section
            className={
                "optimizer-workspace-column optimizer-lock-column " +
                (active ? "flex" : "hidden") +
                " flex-col lg:flex"
            }
            aria-labelledby="optimizer-locks-heading"
        >
            {compactHeading ? (
                <h3 id="optimizer-locks-heading" className="sr-only">
                    {t("Blokady buildu")}
                </h3>
            ) : (
                <header className="optimizer-column-heading">
                    <div>
                        <span className="optimizer-heading-icon" aria-hidden="true">
                            ◈
                        </span>
                        <h3 id="optimizer-locks-heading">{t("Blokady buildu")}</h3>
                        <HelpHint kind="locks" label="Blokady" />
                    </div>
                </header>
            )}
            {exclusions && (
                <div
                    className="optimizer-lock-filters"
                    role="group"
                    aria-label={t("Blokady buildu")}
                >
                    <button
                        type="button"
                        aria-pressed={!exclusionsActive}
                        onClick={() => setShowExclusions(false)}
                    >
                        {t("Przedmioty")}
                    </button>
                    <button
                        type="button"
                        aria-pressed={exclusionsActive}
                        aria-label={t("Wykluczenia Doradcy")}
                        onClick={() => setShowExclusions(true)}
                    >
                        {t("Wykluczenia")}
                    </button>
                </div>
            )}
            {visibleSlots.length > 0 && (
                <div className="optimizer-lock-legend" hidden={exclusionsActive}>
                    <span>
                        <OptimizerLockGlyph kind="slot" small />
                        {t("Cały przedmiot (slot)")}
                    </span>
                    <span>
                        <OptimizerLockGlyph kind="drif" small />
                        {t("Pojedynczy drif")}
                    </span>
                    <span>
                        <OptimizerLockGlyph kind="inherited" small />
                        {t("Blokada ze slotu")}
                    </span>
                </div>
            )}
            <div
                className={
                    "optimizer-lock-list custom-scrollbar" + (tableLayout ? " is-slot-table" : "")
                }
                hidden={exclusionsActive}
                role={tableLayout ? "group" : undefined}
                aria-label={tableLayout ? t("Blokady buildu") : undefined}
            >
                {visibleSlots.length === 0 && (
                    <p className="optimizer-lock-empty">{t("Brak wyposażenia do zablokowania.")}</p>
                )}
                {tableLayout && visibleSlots.length > 0 && (
                    <OptimizerLockTables
                        slots={equippedSlots}
                        drifs={drifs}
                        lockedSlots={lockedSlots}
                        lockedDrifs={lockedDrifs}
                        onToggleSlot={onToggleSlot}
                        onToggleDrif={onToggleDrif}
                    />
                )}
                {!tableLayout &&
                    visibleSlots.map(({ slot, slotData, item }) => {
                        // Preserve the original socket index when omitting empty sockets.
                        const occupiedDrifs = (slotData?.drifIds || [])
                            .map((drifId, index) => ({ drifId, index }))
                            .filter(
                                ({ drifId, index }) =>
                                    hasIdentifier(drifId) ||
                                    lockedDrifs?.[slot.key]?.includes(index)
                            );
                        const slotLocked = Boolean(lockedSlots?.includes(slot.key));
                        const canExpand = Boolean(item && occupiedDrifs.length);
                        const expanded = canExpand && expandedSlot === slot.key;
                        const SlotLabel = canExpand ? "button" : "div";
                        return (
                            <article
                                key={slot.key}
                                className={
                                    "optimizer-lock-card" +
                                    (slotLocked ? " optimizer-lock-card-locked" : "")
                                }
                            >
                                <div className="optimizer-lock-card-main">
                                    <SlotLabel
                                        className={
                                            "optimizer-lock-card-toggle " +
                                            (canExpand ? "" : "is-static")
                                        }
                                        {...(canExpand
                                            ? {
                                                  type: "button",
                                                  onClick: () =>
                                                      setExpandedSlot(expanded ? null : slot.key),
                                                  "aria-expanded": expanded,
                                              }
                                            : {})}
                                    >
                                        <span
                                            className={
                                                "equipment-slot-icon equipment-slot-icon-" +
                                                slot.key
                                            }
                                            aria-hidden="true"
                                        />
                                        <span className="optimizer-lock-copy">
                                            <span className="optimizer-lock-label">
                                                {t(slot.label)}
                                            </span>
                                            <strong title={item?.name}>
                                                {item?.name || t("Brak przedmiotu")}
                                            </strong>
                                        </span>
                                        {item?.tier && (
                                            <small>
                                                {t("Tier ")}
                                                {t(item.tier)}
                                            </small>
                                        )}
                                    </SlotLabel>
                                    {item && (
                                        <OptimizerLockButton
                                            kind="slot"
                                            locked={slotLocked}
                                            title={t(
                                                slotLocked ? "Odblokuj slot" : "Zablokuj cały slot"
                                            )}
                                            className="optimizer-lock-button"
                                            onClick={() => onToggleSlot(slot.key)}
                                        />
                                    )}
                                </div>
                                {expanded && item && (
                                    <div className="optimizer-lock-drifs">
                                        {occupiedDrifs.map(({ drifId, index }) => (
                                            <OptimizerLockDrif
                                                key={index}
                                                drif={drifs.find(
                                                    (entry) => String(entry.id) === String(drifId)
                                                )}
                                                index={index}
                                                slotKey={slot.key}
                                                locked={Boolean(
                                                    lockedDrifs?.[slot.key]?.includes(index)
                                                )}
                                                slotLocked={slotLocked}
                                                onToggle={onToggleDrif}
                                                t={t}
                                            />
                                        ))}
                                    </div>
                                )}
                            </article>
                        );
                    })}
            </div>
            {exclusions && (
                <div className="optimizer-lock-list custom-scrollbar" hidden={!exclusionsActive}>
                    {exclusions}
                </div>
            )}
        </section>
    );
};

export default OptimizerLocksColumn;
