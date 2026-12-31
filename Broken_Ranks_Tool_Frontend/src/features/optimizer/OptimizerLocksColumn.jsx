import { stoneModifierAttrs } from "../../shared/ui/modifierPresentation";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { useMemo, useState } from "react";
import { SLOTS } from "../../shared/domain/equipment/equipmentSlots";
import CategoryIcon from "../../shared/ui/CategoryIcon";
import HelpHint from "../help/HelpHint";

const LockIcon = ({ locked, small = false }) => (
    <svg
        className={small ? "h-3 w-3" : "h-3.5 w-3.5"}
        fill={locked ? "currentColor" : "none"}
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
    >
        <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d={
                locked
                    ? "M7 10V7a5 5 0 0110 0v3m-11 0h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
                    : "M8 10V7a4 4 0 118 0m-10 3h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
            }
        />
    </svg>
);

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
    const gridLayout = layout === "grid";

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
    // Vacant, unlocked slots cannot be edited here. The source overview
    // already reports equipment coverage; retain any saved lock or item ID.
    const visibleSlots = equippedSlots.filter(({ slot, slotData, item }) =>
        Boolean(
            item ||
            hasIdentifier(slotData?.itemId) ||
            slotData?.drifIds?.some(hasIdentifier) ||
            lockedSlots?.includes(slot.key) ||
            lockedDrifs?.[slot.key]?.length
        )
    );
    // Keep every slot in its usual position in the desktop grid once a build exists.
    const displayedSlots = gridLayout && visibleSlots.length ? equippedSlots : visibleSlots;
    const [expandedSlot, setExpandedSlot] = useState(
        () =>
            visibleSlots.find(
                ({ item, slotData }) => item && slotData?.drifIds?.some(hasIdentifier)
            )?.slot.key || null
    );

    return (
        <section
            className={`optimizer-workspace-column optimizer-lock-column ${active ? "flex" : "hidden"} flex-col lg:flex`}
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
            <div
                className={
                    "optimizer-lock-list custom-scrollbar" + (gridLayout ? " is-slot-grid" : "")
                }
                hidden={exclusionsActive}
                role={gridLayout ? "group" : undefined}
                aria-label={gridLayout ? t("Blokady buildu") : undefined}
            >
                {visibleSlots.length === 0 && (
                    <p className="optimizer-lock-empty">{t("Brak wyposażenia do zablokowania.")}</p>
                )}
                {displayedSlots.map(({ slot, slotData, item }) => {
                    // Preserve the original socket index even when empty sockets
                    // are omitted from this presentation-only list.
                    const occupiedDrifs = (slotData?.drifIds || [])
                        .map((drifId, index) => ({ drifId, index }))
                        .filter(
                            ({ drifId, index }) =>
                                hasIdentifier(drifId) || lockedDrifs?.[slot.key]?.includes(index)
                        );
                    const slotLocked = Boolean(lockedSlots?.includes(slot.key));
                    const canExpand = !gridLayout && Boolean(item && occupiedDrifs.length);
                    const expanded = gridLayout || (canExpand && expandedSlot === slot.key);
                    const SlotLabel = canExpand ? "button" : "div";
                    return (
                        <article
                            key={slot.key}
                            className={`optimizer-lock-card ${slotLocked ? "optimizer-lock-card-locked" : ""}`}
                        >
                            <div className="optimizer-lock-card-main">
                                <SlotLabel
                                    className={`optimizer-lock-card-toggle ${canExpand ? "" : "is-static"}`}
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
                                        className={`equipment-slot-icon equipment-slot-icon-${slot.key}`}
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
                                    <button
                                        type="button"
                                        onClick={() => onToggleSlot(slot.key)}
                                        title={t(
                                            slotLocked ? "Odblokuj slot" : "Zablokuj cały slot"
                                        )}
                                        aria-pressed={slotLocked}
                                        className="optimizer-lock-button"
                                    >
                                        <LockIcon locked={slotLocked} />
                                    </button>
                                )}
                            </div>
                            {expanded && (item || gridLayout) && (
                                <div className="optimizer-lock-drifs">
                                    {occupiedDrifs.map(({ drifId, index }) => {
                                        const drif = drifs.find(
                                            (candidate) => String(candidate.id) === String(drifId)
                                        );
                                        const drifLocked =
                                            lockedDrifs?.[slot.key]?.includes(index) || slotLocked;
                                        return (
                                            <div
                                                key={`${slot.key}-${index}`}
                                                className={`optimizer-lock-drif ${drifLocked ? "optimizer-lock-drif-locked" : ""}`}
                                                data-category={drif?.category?.toLowerCase()}
                                            >
                                                <span className="optimizer-lock-drif-copy">
                                                    <CategoryIcon
                                                        kind="drif"
                                                        category={drif?.category}
                                                        className="optimizer-lock-drif-category-icon"
                                                    />
                                                    <span
                                                        {...stoneModifierAttrs(drif)}
                                                        title={
                                                            drif
                                                                ? drif.name + " (" + drif.size + ")"
                                                                : undefined
                                                        }
                                                    >
                                                        {drif
                                                            ? `${drif.name} (${drif.size})`
                                                            : "Pusty drif"}
                                                    </span>
                                                </span>
                                                {drif && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onToggleDrif(slot.key, index)
                                                        }
                                                        disabled={slotLocked}
                                                        aria-pressed={drifLocked}
                                                        title={t(
                                                            drifLocked
                                                                ? "Odblokuj drif"
                                                                : "Zablokuj drif"
                                                        )}
                                                    >
                                                        <LockIcon locked={drifLocked} small />
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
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
