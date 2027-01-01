import { describe, expect, it } from "vitest";
import { createDrifComposition } from "./drifComparison";

const build = (id, itemId) => ({
    id,
    name: id,
    payload: {
        build: {
            requestData: {
                slots: { helmet: { itemId, drifIds: [], drifLevels: {} } },
            },
        },
    },
});

describe("drif comparison", () => {
    it("ignores empty positions without shifting the levels of occupied ones", () => {
        const left = build("a", 1);
        const right = build("b", 1);
        for (const record of [left, right]) {
            record.payload.build.requestData.slots.helmet.drifIds = ["", null, "8"];
            record.payload.build.requestData.slots.helmet.drifLevels = { 2: 6 };
        }
        const result = createDrifComposition(
            [left, right],
            [
                {
                    id: 8,
                    name: "Band",
                    bonusType: "CRITICAL_CHANCE",
                    category: "OFFENSIVE",
                    size: "SUBDRIF",
                },
            ]
        );
        expect(result.builds.map((record) => record.total)).toEqual([1, 1]);
        expect(result.common).toMatchObject([
            {
                id: "8",
                count: 1,
                locationsByBuild: [
                    { id: "a", locations: [{ level: 6 }] },
                    { id: "b", locations: [{ level: 6 }] },
                ],
            },
        ]);
        expect(result.common).toHaveLength(1);
    });
    it("finds the shared core and compares category and size distributions", () => {
        const left = build("a", 1);
        left.payload.build.requestData.slots.helmet.drifIds = [8, 9, 9];
        left.payload.build.requestData.slots.helmet.drifLevels = { 0: 21, 1: 11, 2: 16 };
        const right = build("b", 2);
        right.payload.build.requestData.slots.helmet.drifIds = [8, 10];
        right.payload.build.requestData.slots.helmet.drifLevels = { 0: 16, 1: 6 };
        const analysis = createDrifComposition(
            [left, right],
            [
                {
                    id: 8,
                    name: "Ling",
                    bonusType: "CRITICAL_CHANCE",
                    category: "OFFENSIVE",
                    size: "SUBDRIF",
                },
                {
                    id: 9,
                    name: "Teld",
                    bonusType: "DAMAGE_REDUCTION",
                    category: "DEFENSIVE",
                    size: "BIDRIF",
                },
                {
                    id: 10,
                    name: "Alom",
                    bonusType: "MANA_REGEN",
                    category: "UTILITY",
                    size: "MAGNIDRIF",
                },
            ]
        );

        expect(analysis.common).toMatchObject([
            {
                id: "8",
                name: "Ling",
                count: 1,
                locationsByBuild: [
                    { id: "a", locations: [{ level: 21 }] },
                    { id: "b", locations: [{ level: 16 }] },
                ],
            },
        ]);
        expect(analysis.builds[0].categories.DEFENSIVE).toMatchObject({
            count: 2,
            sizes: { BIDRIF: 2 },
        });
        expect(analysis.outsideCommon[0].entries).toMatchObject([{ id: "9", count: 2 }]);
        expect(analysis.outsideCommon[1].entries).toMatchObject([{ id: "10", count: 1 }]);
    });

    it("prefers matching item slots when separating shared and extra copies", () => {
        const first = build("first", 1);
        first.payload.build.requestData.slots.helmet.drifIds = [8];
        first.payload.build.requestData.slots.helmet.drifLevels = { 0: 21 };
        first.payload.build.requestData.slots.armor = {
            itemId: 2,
            drifIds: [8],
            drifLevels: { 0: 16 },
        };
        const second = build("second", 3);
        second.payload.build.requestData.slots = {
            armor: { itemId: 2, drifIds: [8], drifLevels: { 0: 11 } },
        };
        const third = build("third", 4);
        third.payload.build.requestData.slots = {
            armor: { itemId: 2, drifIds: [8], drifLevels: { 0: 6 } },
        };
        const analysis = createDrifComposition(
            [first, second, third],
            [{ id: 8, name: "Ling", category: "OFFENSIVE", size: "SUBDRIF" }]
        );
        expect(analysis.common[0]).toMatchObject({
            id: "8",
            count: 1,
            locationsByBuild: [
                { id: "first", locations: [{ slotKey: "armor", itemId: 2, level: 16 }] },
                { id: "second", locations: [{ slotKey: "armor", itemId: 2, level: 11 }] },
                { id: "third", locations: [{ slotKey: "armor", itemId: 2, level: 6 }] },
            ],
        });
        expect(analysis.common[0].locationsByBuild[0].locations).toEqual([
            { slotKey: "armor", itemId: 2, level: 16 },
        ]);
        expect(analysis.outsideCommon[0].entries).toMatchObject([
            { id: "8", count: 1, locations: [{ slotKey: "helmet", itemId: 1, level: 21 }] },
        ]);
        expect(analysis.outsideCommon[1].entries).toEqual([]);
        expect(analysis.outsideCommon[2].entries).toEqual([]);
    });

    it("separates shared and remaining copies across three builds", () => {
        const records = [build("a", 1), build("b", 2), build("c", 3)];
        const ids = [
            [8, 8, 9],
            [8, 9],
            [8, 8],
        ];
        records.forEach((record, index) => {
            record.payload.build.requestData.slots.helmet.drifIds = ids[index];
            record.payload.build.requestData.slots.helmet.drifLevels = { 0: 21, 1: 11, 2: 6 };
        });
        const analysis = createDrifComposition(records, [
            { id: 8, name: "Band", size: "SUBDRIF", category: "OFFENSIVE" },
            { id: 9, name: "Teld", size: "BIDRIF", category: "OFFENSIVE" },
        ]);
        expect(analysis.common.map(({ id, count }) => ({ id, count }))).toEqual([
            { id: "8", count: 1 },
        ]);
        expect(
            analysis.outsideCommon.map(({ entries }) =>
                entries.map(({ id, count }) => ({ id, count }))
            )
        ).toEqual([
            [
                { id: "8", count: 1 },
                { id: "9", count: 1 },
            ],
            [{ id: "9", count: 1 }],
            [{ id: "8", count: 1 }],
        ]);
    });
});
