import { describe, expect, it } from "vitest";
import { modifierCategoryAttrs, stoneModifierAttrs } from "./modifierPresentation";

describe("semantic modifier name colors", () => {
    it.each([
        ["CRITICAL_CHANCE", "offensive"],
        ["DEFENSE_MELEE", "defensive"],
        ["MANA_REGEN", "utility"],
    ])("maps %s by its stable key", (bonusType, category) => {
        expect(modifierCategoryAttrs(undefined, bonusType)).toEqual({
            "data-modifier-category": category,
        });
    });

    it("uses catalog categories and leaves unknown names or item rarity alone", () => {
        expect(modifierCategoryAttrs(undefined, "NEW_MOD", { NEW_MOD: "UTILITY" })).toEqual({
            "data-modifier-category": "utility",
        });
        expect(stoneModifierAttrs({ category: "DEFENSIVE", bonusType: "NEW_MOD" })).toEqual({
            "data-modifier-category": "defensive",
        });
        expect(stoneModifierAttrs({ category: "OFFENSIVE" }, "ITEM")).toEqual({});
        expect(stoneModifierAttrs({ category: "UNIVERSAL" }, "ORB")).toEqual({
            "data-modifier-category": undefined,
        });
        expect(modifierCategoryAttrs(undefined, "UNKNOWN")).toEqual({
            "data-modifier-category": undefined,
        });
    });
});
