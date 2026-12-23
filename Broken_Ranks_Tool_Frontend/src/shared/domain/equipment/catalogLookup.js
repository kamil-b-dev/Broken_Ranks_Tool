// Only the catalog owner registers immutable-by-contract server snapshots.
// Callers with temporary or mutable lists retain ordinary find semantics.
const readonlyIndexes = new WeakMap();

export const registerReadonlyCatalog = (catalog) => {
    readonlyIndexes.set(catalog, null);
    return catalog;
};

export const findCatalogTemplate = (catalog, id) => {
    if (!readonlyIndexes.has(catalog)) {
        return catalog?.find((entry) => String(entry.id) === String(id));
    }
    let index = readonlyIndexes.get(catalog);
    if (!index) {
        index = new Map();
        for (const entry of catalog) {
            const key = String(entry.id);
            // Array.find returned the first matching ID.
            if (!index.has(key)) index.set(key, entry);
        }
        readonlyIndexes.set(catalog, index);
    }
    return index.get(String(id));
};
