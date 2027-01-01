import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useEquipment } from "../../../shared/state/EquipmentContext";
import {
    normalizeReorganization,
    reorganizationStones,
    upgradeRows,
    reservationItems,
    insertionRows,
} from "./reorganizationConfiguration";
import { reorganizationItemSpace, reorganizationPreflight } from "./reorganizationPreflight";
import ReorganizationConstraintFields from "./ReorganizationConstraintFields";
import ReorganizationUpgradeFields from "./ReorganizationUpgradeFields";
import ReorganizationInsertionFields from "./ReorganizationInsertionFields";
import ReorganizationReservationFields from "./ReorganizationReservationFields";
import "./reorganization.css";

const TASKS = [
    ["UPGRADE", "Ulepsz drify", "↑", "Wskaż posiadany drif i jego docelową wersję."],
    ["INSERT", "Wstaw drif", "+", "Wybierz kamień z plecaka, który chcesz umieścić w ekwipunku."],
    [
        "RESERVE",
        "Zwolnij miejsce",
        "◇",
        "Wskaż przedmiot i wymaganą liczbę wolnych gniazd lub pojemność.",
    ],
];

export default function ReorganizationGoalsPanel({
    settings,
    onChange,
    disabled = false,
    result,
    section = "all",
}) {
    const { t } = useTranslation();
    const {
        requestData,
        data,
        lockedSlots = [],
        lockedDrifs = {},
        backpack = [],
        gameRules,
        stats,
    } = useEquipment();
    const completed = Boolean(
        result?.applied &&
        result.reorganizationOptions &&
        result.reorganizationOptions.task !== "ARRANGE"
    );
    const options = normalizeReorganization(settings.reorganization);
    const stones = reorganizationStones({
        slots: requestData.slots,
        data,
        lockedSlots,
        lockedDrifs,
    });
    const rows = upgradeRows(options).map((row, index) => {
        const requested =
            result?.reorganizationOptions?.upgrades?.[index] ||
            result?.reorganizationOptions?.upgrade;
        if (!completed || !requested) return row;
        const destination = result.reorganizationDrifUsages?.find(
            (usage) =>
                usage.sourceSlotKey === requested.sourceSlotKey &&
                usage.sourceDrifIndex === requested.sourceDrifIndex
        );
        return destination
            ? {
                  ...row,
                  source: `${destination.slotKey}:${destination.drifIndex}`,
                  targetTemplateId: requested.targetTemplateId,
                  targetLevel:
                      requestData.slots[destination.slotKey]?.drifLevels?.[destination.drifIndex] ??
                      requested.targetLevel,
              }
            : row;
    });
    const update = (patch) =>
        onChange({ ...settings, reorganization: { ...options, upgrades: rows, ...patch } });
    const updateRow = (index, patch) =>
        update({ upgrades: rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
    const itemChoices = reservationItems({ slots: requestData.slots, data });
    const reserved =
        itemChoices.find((item) => item.slotKey === options.reservation.slotKey) || itemChoices[0];
    const loose = backpack.filter((entry) => entry.kind === "DRIF");
    const inserts = insertionRows(options);
    const input = { slots: requestData.slots, data, lockedSlots, lockedDrifs, backpack, gameRules };
    const preflight = reorganizationPreflight(settings, input);
    const space = reserved ? reorganizationItemSpace(reserved, stones, gameRules) : null;
    const updateInsertion = (index, patch) =>
        update({ insertions: inserts.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
    const advancedFields = (
        <ReorganizationConstraintFields
            options={options}
            stones={stones}
            stats={stats}
            gameRules={gameRules}
            update={update}
        />
    );
    return (
        <fieldset
            className={`reorganization-goals custom-scrollbar ${section === "constraints" ? "reorganization-constraints" : ""}`}
            data-reorganization-task={options.task}
            disabled={disabled}
        >
            <legend className="sr-only">
                {t(
                    section === "constraints" ? "Ustawienia i ograniczenia" : "Reorganizacja drifów"
                )}
            </legend>
            {section !== "constraints" && (
                <>
                    <div
                        className="reorganization-tasks"
                        role="group"
                        aria-label={t("Zadanie reorganizacji")}
                    >
                        {TASKS.map(([task, label, marker]) => (
                            <button
                                key={task}
                                type="button"
                                aria-pressed={options.task === task}
                                data-reorganization-task={task}
                                onClick={() => update({ task })}
                            >
                                <span className="reorganization-task-marker" aria-hidden="true">
                                    {marker}
                                </span>
                                {t(label)}
                            </button>
                        ))}
                    </div>
                    {TASKS.some(([task]) => task === options.task) && (
                        <p className="reorganization-task-description">
                            {t(TASKS.find(([task]) => task === options.task)[3])}
                        </p>
                    )}
                    {completed && (
                        <p role="status" className="reorganization-completed">
                            {t("Zastosowano. Wybierz kolejne zadanie lub kamienie.")}
                        </p>
                    )}
                    {options.task === "UPGRADE" && (
                        <ReorganizationUpgradeFields
                            rows={rows}
                            stones={stones}
                            drifs={data.drifs}
                            completed={completed}
                            update={update}
                            updateRow={updateRow}
                        />
                    )}
                    {options.task === "INSERT" && (
                        <ReorganizationInsertionFields
                            inserts={inserts}
                            loose={loose}
                            drifs={data.drifs}
                            itemChoices={itemChoices}
                            options={options}
                            completed={completed}
                            update={update}
                            updateInsertion={updateInsertion}
                        />
                    )}
                    {options.task === "RESERVE" && (
                        <ReorganizationReservationFields
                            reserved={reserved}
                            itemChoices={itemChoices}
                            reservation={options.reservation}
                            space={space}
                            update={update}
                        />
                    )}
                    {!completed && preflight.message && (
                        <p role="status" className="reorganization-preflight">
                            {t(preflight.message)}
                        </p>
                    )}
                </>
            )}
            {section === "constraints" && (
                <div className="reorganization-advanced reorganization-advanced-open">
                    {advancedFields}
                </div>
            )}
            {section === "all" && (
                <details className="reorganization-advanced">
                    <summary>{t("Ustawienia zaawansowane")}</summary>
                    {advancedFields}
                </details>
            )}
        </fieldset>
    );
}
