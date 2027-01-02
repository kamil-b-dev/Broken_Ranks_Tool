import { expect, test } from "@playwright/test";
import { createContractValidator, loadApiContract } from "../../../scripts/api-contract.mjs";

test("the real catalog maximizes existing stones and returns contract-valid patches", async ({
    request,
}) => {
    const validate = createContractValidator(await loadApiContract());
    const catalog = await (await request.get("/api/initial-data")).json();
    const item = catalog.items.find(
        (entry) => entry.category === "HELMET" && entry.rarity === "RARE" && entry.capacity >= 4
    );
    const drif = catalog.drifs.find(
        (entry) => entry.size === "ARCYDRIF" && entry.bonusType === "MANA_REGEN"
    );
    const orb = catalog.orbs.find((entry) => entry.size === "SUBORB");
    expect(item && drif && orb).toBeTruthy();

    for (const [kind, slot, expected] of [
        ["DRIFS", { itemId: item.id, itemStars: 1, drifIds: [drif.id] }, { drifLevels: { 0: 21 } }],
        ["ORBS", { itemId: item.id, itemStars: 1, orbIds: [orb.id] }, { orbLevels: [1] }],
    ]) {
        const response = await request.post("/api/calculator/maximize-levels", {
            data: { kind, slots: { helmet: slot } },
        });
        expect(response.status()).toBe(200);
        const result = await response.json();
        validate("MaximizeStoneLevelsResult", result);
        expect(result).toEqual({ updates: { helmet: expected }, warnings: [] });
    }
});
