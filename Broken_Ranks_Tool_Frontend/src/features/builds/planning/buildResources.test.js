import { describe, expect, it } from "vitest";
import { findMissingResources } from "./buildResources";

const data = {
    items: [{ id: 1, name: "Hełm" }],
    drifs: [
        { id: 2, name: "Drif", size: "BIDRIF", bonusType: "X" },
        { id: 3, name: "Większy", size: "MAGNIDRIF", bonusType: "X" },
    ],
    orbs: [],
};
describe("resources required by a target build", () => {
    it("does not treat built-in stones as loose resources and does report custom configuration", () => {
        const catalog = {
            ...data,
            items: [...data.items, { id: 4, name: "Epik", rarity: "EPIC" }],
        };
        const current = { slots: { weapon: { itemId: 4, drifIds: [2], drifLevels: { 0: 6 } } } };
        const target = {
            slots: {
                helmet: { itemId: 1, drifIds: [2], drifLevels: { 0: 6 } },
                ring1: { synergetic: { name: "res", stats: { PŻ: 300 } } },
            },
        };
        const result = findMissingResources(current, [], target, catalog);
        expect(result.find((row) => row.kind === "drif").status).toBe("missing");
        expect(result.find((row) => row.kind === "synergetic").status).toBe("configure");
    });
    it("counts equipped and loose stones once and does not reuse one occurrence", () => {
        const current = {
            slots: { helmet: { itemId: 1, itemStars: 1, drifIds: [2], drifLevels: { 0: 6 } } },
        };
        const target = {
            slots: {
                helmet: { itemId: 1, itemStars: 7, drifIds: [2, 2], drifLevels: { 0: 6, 1: 6 } },
            },
        };
        expect(findMissingResources(current, [], target, data)).toMatchObject([
            { kind: "item", status: "upgrade" },
            { kind: "drif", status: "owned" },
            { kind: "drif", status: "missing" },
        ]);
        expect(
            findMissingResources(
                current,
                [{ kind: "DRIF", templateId: 2, level: 6 }],
                target,
                data
            ).every((row) => row.status !== "missing")
        ).toBe(true);
        expect(current.slots.helmet.itemStars).toBe(1);
    });
    it("recognizes monotonic size/level upgrades and never suggests a downgrade", () => {
        const target = { slots: { helmet: { itemId: 1, drifIds: [3], drifLevels: { 0: 11 } } } };
        const result = findMissingResources(
            { slots: {} },
            [{ kind: "DRIF", templateId: 2, level: 6 }],
            target,
            data
        );
        expect(result.at(-1)).toMatchObject({ status: "upgrade", fromLevel: 6, level: 11 });
        expect(
            findMissingResources(
                { slots: {} },
                [{ kind: "DRIF", templateId: 3, level: 16 }],
                target,
                data
            ).at(-1).status
        ).toBe("missing");
    });

    it("reserves exact occurrences before using another stone for an upgrade", () => {
        const current = {
            slots: { helmet: { itemId: 1, drifIds: [2, 2], drifLevels: { 0: 6, 1: 1 } } },
        };
        const target = {
            slots: { helmet: { itemId: 1, drifIds: [2, 2], drifLevels: { 0: 11, 1: 6 } } },
        };
        const original = structuredClone({ current, target });
        const result = findMissingResources(current, [], target, data);
        expect(result.filter((row) => row.kind === "drif")).toMatchObject([
            { status: "upgrade", fromLevel: 1, level: 11 },
            { status: "owned", fromLevel: 6, level: 6 },
        ]);
        expect({ current, target }).toEqual(original);
    });

    it("reports built-in upgrades without requesting loose copies and preserves owned synergetics", () => {
        const catalog = {
            ...data,
            items: [...data.items, { id: 4, name: "Epik", rarity: "EPIC" }],
        };
        const synergetic = { name: "Ochrona", stats: { PŻ: 300 } };
        const current = {
            slots: {
                weapon: { itemId: 4, drifIds: [2], drifLevels: { 0: 6 }, synergetic },
            },
        };
        const target = {
            slots: {
                weapon: { itemId: 4, drifIds: [2], drifLevels: { 0: 11 }, synergetic },
            },
        };
        const result = findMissingResources(current, [], target, catalog);
        expect(result.filter((row) => row.kind === "drif")).toEqual([]);
        expect(result).toContainEqual(
            expect.objectContaining({ kind: "synergetic", status: "owned" })
        );
        expect(result).toContainEqual(
            expect.objectContaining({
                kind: "built-in",
                name: "Epik · Drif",
                status: "upgrade",
                fromLevel: 6,
                level: 11,
            })
        );
    });

    it("does not substitute a different bonus type or a larger stone for a smaller one", () => {
        const catalog = {
            ...data,
            drifs: [...data.drifs, { id: 5, name: "Inny", size: "SUBDRIF", bonusType: "Y" }],
        };
        const target = { slots: { helmet: { itemId: 1, drifIds: [2], drifLevels: { 0: 6 } } } };
        for (const templateId of [3, 5]) {
            const result = findMissingResources(
                { slots: {} },
                [{ kind: "DRIF", templateId, level: 1 }],
                target,
                catalog
            );
            expect(result.find((row) => row.kind === "drif")).toMatchObject({
                status: "missing",
                id: 2,
            });
        }
    });
});
