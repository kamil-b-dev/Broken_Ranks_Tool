import {
    normalizeDrifCategoryKey,
    resolveDrifCategoryKey,
} from "../domain/equipment/drifCategories";

/** A semantic text role, not a game rule. Unknown categories inherit the UI color. */
export function modifierCategoryAttrs(category, bonusType, categories) {
    const key =
        normalizeDrifCategoryKey(category) ||
        (bonusType ? normalizeDrifCategoryKey(resolveDrifCategoryKey(bonusType, categories)) : "");
    return { "data-modifier-category": key ? key.toLowerCase() : undefined };
}

export function stoneModifierAttrs(stone, kind = "drif", categories) {
    const normalizedKind = kind.toLowerCase();
    if (
        normalizedKind !== "drif" &&
        normalizedKind !== "drifs" &&
        normalizedKind !== "orb" &&
        normalizedKind !== "orbs"
    )
        return {};
    return modifierCategoryAttrs(
        stone?.category,
        normalizedKind.startsWith("drif") ? stone?.bonusType : undefined,
        categories
    );
}
