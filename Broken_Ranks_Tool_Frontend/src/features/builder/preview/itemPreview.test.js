import { describe, expect, it } from "vitest";
import { equipmentWearWarnings } from "./itemPreview";
const data = {
    items: [
        { id: 1, category: "HELMET", name: "A", rarity: "RARE" },
        {
            id: 2,
            category: "HELMET",
            name: "B",
            rarity: "RARE",
            reqLevel: 100,
            allowedClasses: ["KNIGHT"],
        },
    ],
    drifs: [],
    orbs: [],
    gameRules: {},
};
describe("equipment wear requirements", () => {
    it("warns without rejecting theorycrafting and respects unknown class metadata", () => {
        const request = { slots: { helmet: { itemId: 2 } } };
        expect(equipmentWearWarnings(request, data.items, 90, "FIRE_MAGE")).toHaveLength(2);
        expect(equipmentWearWarnings(request, data.items, 100, "KNIGHT")).toEqual([]);
    });
});
