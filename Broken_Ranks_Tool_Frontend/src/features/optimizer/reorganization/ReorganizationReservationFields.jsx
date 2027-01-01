import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useOptimizerLabelContext } from "../optimizerLabelContext";
import { stoneModifierAttrs } from "../../../shared/ui/modifierPresentation";

export default function ReorganizationReservationFields({
    reserved,
    itemChoices,
    reservation,
    space,
    update,
}) {
    const { t } = useTranslation();
    const { getDrifName } = useOptimizerLabelContext();
    return (
        <div className="reorganization-stone reorganization-reservation">
            <label>
                {t("Przedmiot")}
                <select
                    value={reserved?.slotKey || ""}
                    onChange={(event) =>
                        update({
                            reservation: {
                                ...reservation,
                                slotKey: event.target.value,
                            },
                        })
                    }
                >
                    <option value="" disabled>
                        {t("Wybierz przedmiot")}
                    </option>
                    {itemChoices.map((item) => (
                        <option key={item.slotKey} value={item.slotKey}>
                            {t(item.label)} · {item.item.name}
                        </option>
                    ))}
                </select>
            </label>
            <div className="reorganization-target-fields">
                <label>
                    {t("Wymagane wolne gniazda")}
                    <input
                        type="number"
                        min="0"
                        max={reserved?.sockets || 3}
                        value={reservation.freeSockets}
                        onChange={(event) =>
                            update({
                                reservation: {
                                    ...reservation,
                                    freeSockets: event.target.value,
                                },
                            })
                        }
                    />
                </label>
                <label>
                    {t("Wymagana wolna pojemność")}
                    <input
                        type="number"
                        min="0"
                        max={reserved?.capacity || 0}
                        value={reservation.freeCapacity}
                        onChange={(event) =>
                            update({
                                reservation: {
                                    ...reservation,
                                    freeCapacity: event.target.value,
                                },
                            })
                        }
                    />
                </label>
            </div>
            {space && (
                <div
                    className="reorganization-item-space"
                    aria-label={t("Obecne miejsce w przedmiocie")}
                >
                    <dl className="reorganization-space-metrics">
                        <div>
                            <dt>{t("Wolne gniazda")}</dt>
                            <dd>
                                {t(space.freeSockets)}/{t(reserved.sockets)}
                            </dd>
                        </div>
                        <div>
                            <dt>{t("Wolna pojemność")}</dt>
                            <dd>
                                {t(space.freeCapacity ?? "—")}/{t(reserved.capacity)}
                            </dd>
                        </div>
                    </dl>
                    {space.stones.length > 0 && (
                        <ul>
                            {space.stones.map((stone) => (
                                <li key={stone.key}>
                                    <span {...stoneModifierAttrs(stone.drif)}>
                                        {t(getDrifName(stone.drif, stone.drif.name))}
                                    </span>{" "}
                                    · {t(stone.drif.size)} · {stone.level} lvl
                                    {!stone.movable && <> · {t("zablokowany")}</>}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
