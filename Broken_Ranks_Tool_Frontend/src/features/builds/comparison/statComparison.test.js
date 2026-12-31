import { describe, expect, it } from "vitest";
import { createStatComparisonGroups } from "./statComparison";

const build = (id, attack) => ({
    id,
    stats: { ATTACK: attack, HP: 500 },
});

describe("stat comparison", () => {
    it("marks the best and worst displayed values, leaving equal rows neutral", () => {
        const rows = createStatComparisonGroups(
            [build("a", 100), build("b", 120), build("c", 110)],
            {
                bonusTranslations: { ATTACK: "Atak" },
            }
        ).character;
        expect(rows.find((row) => row.key === "ATTACK")).toMatchObject({
            label: "Atak",
            bestIndexes: [1],
            worstIndexes: [0],
        });
        expect(rows.find((row) => row.key === "HP")).toMatchObject({
            differs: false,
            bestIndexes: [],
            worstIndexes: [],
        });
    });

    it("reverses the direction for negative reductions, including ties", () => {
        const groups = createStatComparisonGroups(
            ["-5%", "-20%", "-20%"].map((value) => ({ stats: { MANA_USAGE_REDUCTION: value } }))
        );
        expect(groups.drifs.UTILITY[0]).toMatchObject({
            values: ["-5%", "-20%", "-20%"],
            bestIndexes: [1, 2],
            worstIndexes: [0],
        });
    });

    it("ranks displayed values even when they exceed a cap", () => {
        const groups = createStatComparisonGroups(
            [
                { stats: { CRITICAL_CHANCE: "64%", MANA_USAGE_REDUCTION: "-80%" } },
                { stats: { CRITICAL_CHANCE: "62%", MANA_USAGE_REDUCTION: "-60%" } },
                { stats: { CRITICAL_CHANCE: "59%", MANA_USAGE_REDUCTION: "-40%" } },
            ],
            { drifMaxCaps: { CRITICAL_CHANCE: 60, MANA_USAGE_REDUCTION: -60 } }
        );
        for (const row of [groups.drifs.OFFENSIVE[0], groups.drifs.UTILITY[0]]) {
            expect(row).toMatchObject({ bestIndexes: [0], worstIndexes: [2] });
        }
    });

    it("treats an absent drif as zero only for calculated builds", () => {
        const groups = createStatComparisonGroups([
            { stats: { CRITICAL_CHANCE: "12%", MANA_USAGE_REDUCTION: "-20%" } },
            { stats: { HP: 500 } },
            { stats: null },
        ]);
        expect(groups.drifs.OFFENSIVE[0]).toMatchObject({
            values: ["12%", null, null],
            bestIndexes: [0],
            worstIndexes: [1],
        });
        expect(groups.drifs.UTILITY[0]).toMatchObject({
            bestIndexes: [0],
            worstIndexes: [1],
        });
        const incomplete = createStatComparisonGroups([
            { stats: { CRITICAL_CHANCE: "12%" } },
            { stats: {} },
            {},
        ]);
        expect(incomplete.drifs.OFFENSIVE[0]).toMatchObject({ bestIndexes: [], worstIndexes: [] });
    });

    it("separates character, orb, and drif values into category groups", () => {
        const left = {
            ...build("a", 100),
            stats: { ATTACK: 100, ORB_HP: 20, CRITICAL_CHANCE: 8, MANA_REGEN: 3 },
            statSources: {
                drifCategories: { CRITICAL_CHANCE: "OFFENSIVE", MANA_REGEN: "UTILITY" },
                orbBonusTypes: ["ORB_HP"],
            },
        };
        const right = {
            ...left,
            id: "b",
            stats: { ATTACK: 120, ORB_HP: 20, CRITICAL_CHANCE: 10, MANA_REGEN: 4 },
        };
        const groups = createStatComparisonGroups([left, right], {
            bonusTranslations: { ATTACK: "Atak" },
        });

        expect(groups.character.map((row) => row.key)).toEqual(["ATTACK"]);
        expect(groups.orbs.map((row) => row.key)).toEqual(["ORB_HP"]);
        expect(groups.drifs.OFFENSIVE.map((row) => row.key)).toEqual(["CRITICAL_CHANCE"]);
        expect(groups.drifs.UTILITY.map((row) => row.key)).toEqual(["MANA_REGEN"]);
    });
});
