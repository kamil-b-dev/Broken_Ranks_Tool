import { findCatalogTemplate } from "../../../shared/domain/equipment/catalogLookup";

export const equipmentWearWarnings = (request, items, level, selectedClass = "AUTO") => {
    const weapon = findCatalogTemplate(items, request.slots?.weapon?.itemId);
    const profession =
        selectedClass === "AUTO" && weapon?.allowedClasses?.length === 1
            ? weapon.allowedClasses[0]
            : selectedClass;
    return Object.entries(request.slots || {}).flatMap(([slot, configuration]) => {
        const item = findCatalogTemplate(items, configuration?.itemId);
        if (!item) return [];
        const warnings = [];
        if (Number.isFinite(level) && item.reqLevel > level)
            warnings.push({ slot, name: item.name, reason: "level", required: item.reqLevel });
        if (
            profession &&
            profession !== "AUTO" &&
            item.allowedClasses?.length &&
            !item.allowedClasses.includes(profession)
        )
            warnings.push({ slot, name: item.name, reason: "profession" });
        return warnings;
    });
};
