import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useEffect, useRef, useState } from "react";
import {
    useEquipmentCatalogState,
    useEquipmentSetup,
    useEquipmentBackpack,
} from "../../../shared/state/EquipmentContext";
import { SLOTS } from "../../../shared/domain/equipment/equipmentSlots";
import { useBuilderWorkspace } from "../useBuilderWorkspace";
import { maximizeStoneLevels } from "../maximizeStoneLevels";
import { useMobileBuilderRoute } from "./useMobileBuilderRoute";
import MobileGearSlot from "./MobileGearSlot";
import MobileCharacterPanel from "./MobileCharacterPanel";
import MobileStatsPanel from "./MobileStatsPanel";
import "./mobile-builder.css";
import BackpackGrid from "../backpack/BackpackGrid";
import BackpackEditor from "../backpack/BackpackEditor";
import { useBackpackWorkspace } from "../backpack/useBackpackWorkspace";
import "../backpack/backpack.css";
import EquipmentRemovalActions from "../backpack/EquipmentRemovalActions";
import HelpButton from "../../help/HelpButton";
import EquipmentRequirements from "../preview/EquipmentRequirements";
import ItemReplacementPreview from "../preview/ItemReplacementPreview";
import SynergeticEditor from "../synergetics/SynergeticEditor";

export default function MobileBuilderWorkspace() {
    const { t } = useTranslation();

    const equipment = { ...useEquipmentCatalogState(), ...useEquipmentSetup() };
    const { data, requestData, gameRules, handleSlotUpdate } = equipment;
    const inventory = useEquipmentBackpack();
    const backpack = useBackpackWorkspace({
        entries: inventory.backpack,
        onChange: inventory.onBackpackChange,
        data,
        gameRules,
        importRevision: inventory.backpackImportRevision,
    });
    const model = useBuilderWorkspace({ items: data.items, slots: requestData.slots });
    const route = useMobileBuilderRoute();
    const heading = useRef(null);
    const slotIndex = SLOTS.indexOf(route.slot);
    const previousSlot = SLOTS[slotIndex - 1];
    const nextSlot = SLOTS[slotIndex + 1];
    const lastSlot = useRef(null);
    const listScrollPosition = useRef(0);
    const [warnings, setWarnings] = useState([]);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        if (!route.slot && lastSlot.current && route.section === "equipment") {
            window.scrollTo({ top: listScrollPosition.current, behavior: "instant" });
            document
                .getElementById(`mobile-slot-${lastSlot.current}`)
                ?.focus({ preventScroll: true });
        } else {
            window.scrollTo({ top: 0, behavior: "instant" });
            heading.current?.focus({ preventScroll: true });
        }
        lastSlot.current = route.slot?.key;
    }, [route.section, route.slot]);

    const maximize = (kind) => {
        const result = maximizeStoneLevels({ slots: requestData.slots, ...data, gameRules, kind });
        Object.entries(result.updates).forEach(([key, slot]) => handleSlotUpdate(key, slot));
        setWarnings(result.warnings);
        setRevision((value) => value + 1);
    };

    return (
        <main id="workspace-content" className="mobile-builder">
            <div className="mobile-page-title">
                <div>
                    {route.slot && <span className="mobile-eyebrow">{t("Kreator ekwipunku")}</span>}
                    {route.slot ? (
                        <h1 ref={heading} tabIndex={-1}>
                            {t(route.slot.label)}
                        </h1>
                    ) : (
                        <h1 ref={heading} tabIndex={-1}>
                            {t("Kreator ekwipunku")}
                        </h1>
                    )}
                </div>
                <span className="mobile-count">
                    {t(model.equippedSlotCount)}
                    <small> / 12</small>
                </span>
            </div>
            <div className="help-workspace-action">
                <HelpButton topic={route.section === "backpack" ? "backpack" : "builder"} />
            </div>
            {route.slot ? (
                <>
                    <button type="button" className="mobile-back" onClick={route.back}>
                        {t("← Wszystkie sloty")}
                    </button>
                    {!requestData.slots?.[route.slot.key]?.synergetic && (
                        <MobileGearSlot
                            key={`${route.slot.key}:${equipment.optimizationTrigger}:${revision}`}
                            slot={route.slot}
                            items={model.itemsBySlot[route.slot.key] || []}
                            pickingItem={route.pickingItem}
                            onPickItem={() => route.change({ slot: route.slot.key, pick: "item" })}
                            onClosePicker={route.back}
                        />
                    )}
                    <SynergeticEditor
                        key={JSON.stringify(requestData.slots?.[route.slot.key]?.synergetic)}
                        slotKey={route.slot.key}
                        slot={requestData.slots?.[route.slot.key]}
                        onUpdate={handleSlotUpdate}
                    />
                    <nav className="mobile-slot-navigation" aria-label={t("Nawigacja po slotach")}>
                        {previousSlot && (
                            <button
                                type="button"
                                onClick={() => route.change({ slot: previousSlot.key }, true)}
                            >
                                <small>{t("Poprzedni slot")}</small>
                                <strong>← {t(previousSlot.label)}</strong>
                            </button>
                        )}
                        {nextSlot && (
                            <button
                                type="button"
                                onClick={() => route.change({ slot: nextSlot.key }, true)}
                            >
                                <small>{t("Następny slot")}</small>
                                <strong>{t(nextSlot.label)} →</strong>
                            </button>
                        )}
                    </nav>
                    <ItemReplacementPreview
                        key={route.slot.key}
                        slotKey={route.slot.key}
                        items={model.itemsBySlot[route.slot.key] || []}
                        data={data}
                        gameRules={gameRules}
                        requestData={requestData}
                    />
                </>
            ) : (
                <>
                    <nav className="mobile-sections" aria-label={t("Sekcje kreatora")}>
                        {[
                            ["equipment", "Ekwipunek"],
                            ["backpack", "Plecak"],
                            ["character", "Postać"],
                            ["stats", "Statystyki"],
                        ].map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-current={route.section === key ? "page" : undefined}
                                onClick={() => route.change({ section: key })}
                            >
                                {t(label)}
                            </button>
                        ))}
                    </nav>
                    <EquipmentRequirements
                        requestData={requestData}
                        items={data.items}
                        level={equipment.characterConfig?.level}
                    />
                    {route.section === "equipment" ? (
                        <>
                            <p className="mobile-builder-guidance">
                                {t("Wybierz slot, aby dodać przedmiot, gwiazdki, orby i drify.")}
                            </p>
                            <div className="mobile-slot-list" aria-label={t("Sloty ekwipunku")}>
                                {SLOTS.map((slot) => {
                                    const item = model.itemForSlot(slot);
                                    const current = requestData.slots[slot.key];
                                    return (
                                        <button
                                            key={slot.key}
                                            id={`mobile-slot-${slot.key}`}
                                            type="button"
                                            className={`mobile-slot-card ${item ? "is-equipped" : ""}`}
                                            onClick={() => {
                                                listScrollPosition.current = window.scrollY;
                                                route.change({ slot: slot.key });
                                            }}
                                            aria-label={t("Edytuj slot: {0}", [t(slot.label)])}
                                        >
                                            <span
                                                className={`equipment-slot-icon equipment-slot-icon-${slot.key}`}
                                                aria-hidden="true"
                                            />
                                            <span className="mobile-slot-copy">
                                                <strong>{t(slot.label)}</strong>
                                                <span>{item?.name || t("Wybierz przedmiot")}</span>
                                                {item && (
                                                    <small>
                                                        {t(current.itemStars || 1)}
                                                        {t(" ★ · Drify:")}
                                                        {t(" ")}
                                                        {t(
                                                            current.drifIds?.filter(Boolean)
                                                                .length || 0
                                                        )}
                                                        {t(" ")}
                                                        {t("· Orby:")}
                                                        {t(" ")}
                                                        {t(
                                                            current.orbIds?.filter(Boolean)
                                                                .length || 0
                                                        )}
                                                        {t(" ")}
                                                    </small>
                                                )}
                                            </span>
                                            <span aria-hidden="true">›</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <section
                                className="mobile-card mobile-bulk-actions"
                                aria-label={t("Poziomy wszystkich kamieni")}
                            >
                                <button type="button" onClick={() => maximize("drifs")}>
                                    {t("Maksymalne poziomy drifów")}
                                </button>
                                <button type="button" onClick={() => maximize("orbs")}>
                                    {t("Maksymalne poziomy orbów")}
                                </button>
                            </section>
                            <EquipmentRemovalActions actions={inventory.equipmentRemoval} />
                            {inventory.backpackEquipNotice && (
                                <p className="mobile-error" role="alert">
                                    {t(inventory.backpackEquipNotice)}
                                </p>
                            )}
                            {warnings.length > 0 && (
                                <div role="status" className="mobile-card">
                                    {warnings.map((warning, index) => (
                                        <p key={index}>{t(warning)}</p>
                                    ))}
                                </div>
                            )}
                            <button
                                type="button"
                                className="mobile-primary"
                                onClick={() => route.change({ section: "stats" })}
                            >
                                {t("Statystyki buildu ")}
                                <span aria-hidden="true">→</span>
                            </button>
                        </>
                    ) : route.section === "backpack" ? (
                        <div className="mobile-backpack">
                            <BackpackGrid
                                entries={inventory.backpack}
                                data={data}
                                gameRules={gameRules}
                                model={backpack}
                            />
                            <BackpackEditor
                                model={backpack}
                                data={data}
                                gameRules={gameRules}
                                syncTrigger={equipment.optimizationTrigger}
                            />
                        </div>
                    ) : route.section === "character" ? (
                        <MobileCharacterPanel />
                    ) : (
                        <MobileStatsPanel requestData={requestData} />
                    )}
                </>
            )}
        </main>
    );
}
