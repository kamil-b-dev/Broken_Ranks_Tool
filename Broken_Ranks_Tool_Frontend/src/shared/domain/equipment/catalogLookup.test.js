import { describe, expect, it } from "vitest";
import { findCatalogTemplate, registerReadonlyCatalog } from "./catalogLookup";

describe("catalog lookup", () => {
    it("preserves string/numeric ID matching, duplicates and object identity", () => {
        const first = { id: 2, name: "first" };
        const catalog = registerReadonlyCatalog([first, { id: "2", name: "second" }, { id: 3 }]);
        expect(findCatalogTemplate(catalog, "2")).toBe(first);
        expect(findCatalogTemplate(catalog, 2)).toBe(first);
        expect(findCatalogTemplate(catalog, 4)).toBeUndefined();
        expect(findCatalogTemplate(catalog, "3")).toBe(catalog[2]);
    });

    it("isolates separate snapshots and observes changes in unregistered lists", () => {
        const initial = registerReadonlyCatalog([{ id: 1 }]);
        const replacement = registerReadonlyCatalog([{ id: 1, name: "new" }]);
        const mutable = [{ id: 1 }];
        expect(findCatalogTemplate(initial, 1)).toBe(initial[0]);
        expect(findCatalogTemplate(replacement, 1)).toBe(replacement[0]);
        expect(findCatalogTemplate(mutable, 1)).toBe(mutable[0]);
        mutable[0].id = 2;
        expect(findCatalogTemplate(mutable, 1)).toBeUndefined();
        expect(findCatalogTemplate(mutable, "2")).toBe(mutable[0]);
        expect(findCatalogTemplate(undefined, 1)).toBeUndefined();
    });
});
