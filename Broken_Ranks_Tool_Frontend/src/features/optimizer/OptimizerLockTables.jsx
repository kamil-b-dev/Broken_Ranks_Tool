import { useTranslation } from "../../shared/i18n/useTranslation";
import OptimizerLockButton from "./OptimizerLockButton";
import OptimizerLockDrif from "./OptimizerLockDrif";

/** Two aligned desktop tables; socket numbers remain the original indices. */
const OptimizerLockTables = ({
    slots,
    drifs,
    lockedSlots,
    lockedDrifs,
    onToggleSlot,
    onToggleDrif,
}) => {
    const { t } = useTranslation();
    const socketCount = Math.max(3, ...slots.map(({ slotData }) => slotData?.drifIds?.length || 0));
    const sockets = Array.from({ length: socketCount }, (_, index) => index);
    const groups = [slots.slice(0, 6), slots.slice(6, 12)];

    return (
        <div className="optimizer-lock-tables">
            {groups.map((group, groupIndex) => (
                <table className="optimizer-lock-table" key={groupIndex}>
                    <caption className="sr-only">
                        {t("Blokady buildu") + " " + (groupIndex + 1)}
                    </caption>
                    <colgroup>
                        <col className="optimizer-lock-item-col" />
                        {sockets.map((index) => (
                            <col key={index} />
                        ))}
                    </colgroup>
                    <thead>
                        <tr>
                            <th scope="col">{t("Przedmiot")}</th>
                            {sockets.map((index) => (
                                <th scope="col" key={index}>
                                    {t("Drif") + " " + (index + 1)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {group.map(({ slot, slotData, item }) => {
                            const slotLocked = Boolean(lockedSlots?.includes(slot.key));
                            const slotLabel = t(slot.label);
                            const action = t(slotLocked ? "Odblokuj slot" : "Zablokuj cały slot");
                            return (
                                <tr
                                    key={slot.key}
                                    className={slotLocked ? "is-slot-locked" : undefined}
                                >
                                    <th scope="row">
                                        <div className="optimizer-lock-table-item">
                                            <span
                                                className={
                                                    "equipment-slot-icon equipment-slot-icon-" +
                                                    slot.key
                                                }
                                                aria-hidden="true"
                                            />
                                            <span className="optimizer-lock-copy">
                                                <span className="optimizer-lock-label">
                                                    {slotLabel}
                                                    {item?.tier
                                                        ? " · " + t("Tier ") + t(item.tier)
                                                        : ""}
                                                </span>
                                                <strong title={item?.name}>
                                                    {item?.name || t("Brak przedmiotu")}
                                                </strong>
                                            </span>
                                            {item && (
                                                <OptimizerLockButton
                                                    kind="slot"
                                                    locked={slotLocked}
                                                    title={action}
                                                    ariaLabel={action + ": " + slotLabel}
                                                    onClick={() => onToggleSlot(slot.key)}
                                                />
                                            )}
                                        </div>
                                    </th>
                                    {sockets.map((index) => {
                                        const drifId = slotData?.drifIds?.[index];
                                        const hasId =
                                            drifId !== undefined &&
                                            drifId !== null &&
                                            drifId !== "";
                                        const drif = hasId
                                            ? drifs.find(
                                                  (entry) => String(entry.id) === String(drifId)
                                              )
                                            : null;
                                        const locked = Boolean(
                                            lockedDrifs?.[slot.key]?.includes(index)
                                        );
                                        return (
                                            <td
                                                key={index}
                                                className={locked ? "is-drif-locked" : undefined}
                                            >
                                                {hasId ||
                                                lockedDrifs?.[slot.key]?.includes(index) ? (
                                                    <OptimizerLockDrif
                                                        drif={drif}
                                                        index={index}
                                                        slotKey={slot.key}
                                                        slotLabel={slotLabel}
                                                        locked={locked}
                                                        slotLocked={slotLocked}
                                                        onToggle={onToggleDrif}
                                                        t={t}
                                                        splitLabel
                                                    />
                                                ) : (
                                                    <span
                                                        className="optimizer-lock-table-empty"
                                                        aria-label={t("Brak drifa")}
                                                    >
                                                        —
                                                    </span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            ))}
        </div>
    );
};

export default OptimizerLockTables;
