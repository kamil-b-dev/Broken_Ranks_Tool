import {
    DRIF_CATEGORY_LABELS,
    DRIF_CATEGORY_ORDER,
    DRIF_SIZE_ORDER,
    normalizeDrifCategoryKey,
    resolveDrifCategoryKey,
} from "../../../shared/domain/equipment/drifCategories";
import { getBuildSlots, isPopulatedId } from "./buildComparisonData";
import { toFiniteNumber } from "./comparisonValues";

const drifSort = (left, right) =>
    DRIF_CATEGORY_ORDER.indexOf(left.category) - DRIF_CATEGORY_ORDER.indexOf(right.category) ||
    DRIF_SIZE_ORDER.indexOf(left.size) - DRIF_SIZE_ORDER.indexOf(right.size) ||
    left.name.localeCompare(right.name, "pl");

const readBuildDrifs = (build, drifById, itemById, gameRules) => {
    const entriesById = new Map();
    Object.entries(getBuildSlots(build)).forEach(([slotKey, slot]) => {
        (slot?.drifIds || []).forEach((id, index) => {
            if (!isPopulatedId(id)) return;
            const template = drifById.get(String(id));
            const bonusType = template?.bonusType || "";
            const category =
                normalizeDrifCategoryKey(template?.category) ||
                normalizeDrifCategoryKey(
                    resolveDrifCategoryKey(bonusType, gameRules.drifBonusCategories)
                );
            const size = String(template?.size || "").toUpperCase();
            const level = toFiniteNumber(slot?.drifLevels?.[index]);
            const key = String(id);
            const existing = entriesById.get(key) || {
                id: key,
                name:
                    template?.name ||
                    template?.description ||
                    gameRules.bonusTranslations?.[bonusType] ||
                    `Drif #${key}`,
                bonusType,
                bonusLabel: gameRules.bonusTranslations?.[bonusType] || bonusType,
                category,
                size,
                count: 0,
                levels: [],
                locations: [],
            };
            existing.count += 1;
            if (level != null) existing.levels.push(level);
            const itemId = slot?.itemId ?? null;
            existing.locations.push({
                slotKey,
                index,
                itemId,
                itemName:
                    (itemId == null ? null : itemById.get(String(itemId))?.name) ||
                    slot?.synergetic?.name ||
                    null,
                level,
            });
            entriesById.set(key, existing);
        });
    });
    return entriesById;
};

const summarizeDrifEntries = (entriesById) => {
    const entries = [...entriesById.values()];
    const allLevels = entries.flatMap((entry) => entry.levels);
    const locationsByBonus = new Map();
    entries.forEach((entry) => {
        if (!entry.bonusType) return;
        const sources = locationsByBonus.get(entry.bonusType) || [];
        sources.push({ id: entry.id, name: entry.name, locations: entry.locations });
        locationsByBonus.set(entry.bonusType, sources);
    });
    return {
        locationsByBonus,
        total: entries.reduce((sum, entry) => sum + entry.count, 0),
        averageLevel: allLevels.length
            ? allLevels.reduce((sum, level) => sum + level, 0) / allLevels.length
            : null,
        categories: Object.fromEntries(
            DRIF_CATEGORY_ORDER.map((category) => {
                const categoryEntries = entries.filter((entry) => entry.category === category);
                const levels = categoryEntries.flatMap((entry) => entry.levels);
                return [
                    category,
                    {
                        label: DRIF_CATEGORY_LABELS[category],
                        count: categoryEntries.reduce((sum, entry) => sum + entry.count, 0),
                        averageLevel: levels.length
                            ? levels.reduce((sum, level) => sum + level, 0) / levels.length
                            : null,
                        sizes: Object.fromEntries(
                            DRIF_SIZE_ORDER.map((size) => [
                                size,
                                categoryEntries
                                    .filter((entry) => entry.size === size)
                                    .reduce((sum, entry) => sum + entry.count, 0),
                            ])
                        ),
                    },
                ];
            })
        ),
    };
};

// Prefer the same item and slot when identifying shared copies, then the same item or slot.
const splitSharedLocations = (matches, count) => {
    const remaining = matches.map((entry) => [...entry.locations]);
    const shared = matches.map(() => []);
    const sameItem = (left, right) =>
        left.itemId != null && right.itemId != null && String(left.itemId) === String(right.itemId);
    const sameSlot = (left, right) => left.slotKey === right.slotKey;

    const takeMatches = (matchesLocation) => {
        let index = 0;
        while (index < remaining[0].length && shared[0].length < count) {
            const candidate = remaining[0][index];
            const indexes = [
                index,
                ...remaining
                    .slice(1)
                    .map((locations) =>
                        locations.findIndex((location) => matchesLocation(candidate, location))
                    ),
            ];
            if (indexes.some((position) => position < 0)) {
                index += 1;
                continue;
            }
            indexes.forEach((position, buildIndex) => {
                shared[buildIndex].push(remaining[buildIndex].splice(position, 1)[0]);
            });
        }
    };

    takeMatches((left, right) => sameItem(left, right) && sameSlot(left, right));
    takeMatches(sameItem);
    takeMatches(sameSlot);
    while (shared[0].length < count) {
        remaining.forEach((locations, index) => shared[index].push(locations.shift()));
    }
    return { shared, remaining };
};

/** Compares the concrete drif templates, sizes, categories, counts, and levels in builds. */
export const createDrifComposition = (builds, drifs = [], gameRules = {}, items = []) => {
    const drifById = new Map(drifs.map((drif) => [String(drif.id), drif]));
    const itemById = new Map(items.map((item) => [String(item.id), item]));
    const entriesByBuild = builds.map((build) =>
        readBuildDrifs(build, drifById, itemById, gameRules)
    );
    const allIds = new Set(entriesByBuild.flatMap((entries) => [...entries.keys()]));
    const common = [];
    const remainingById = new Map();

    allIds.forEach((id) => {
        const matches = entriesByBuild.map((entries) => entries.get(id)).filter(Boolean);
        if (matches.length !== builds.length) return;
        const sharedCount = Math.min(...matches.map((entry) => entry.count));
        const { shared, remaining } = splitSharedLocations(matches, sharedCount);
        const levels = shared.flatMap((locations) =>
            locations.map((location) => location.level).filter((level) => level != null)
        );
        remainingById.set(id, remaining);
        common.push({
            ...matches[0],
            count: sharedCount,
            locations: shared[0],
            locationsByBuild: builds.map((build, index) => ({
                id: build.id,
                name: build.name,
                locations: shared[index],
            })),
            minimumLevel: levels.length ? Math.min(...levels) : null,
            maximumLevel: levels.length ? Math.max(...levels) : null,
        });
    });
    common.sort(drifSort);

    return {
        builds: builds.map((build, index) => ({
            id: build.id,
            name: build.name,
            ...summarizeDrifEntries(entriesByBuild[index]),
        })),
        common,
        outsideCommon: builds.map((build, index) => ({
            id: build.id,
            name: build.name,
            entries: [...entriesByBuild[index].values()]
                .flatMap((entry) => {
                    const locations = remainingById.get(entry.id)?.[index] ?? entry.locations;
                    return locations.length
                        ? [
                              {
                                  ...entry,
                                  count: locations.length,
                                  locations,
                                  levels: locations
                                      .map((location) => location.level)
                                      .filter((level) => level != null),
                              },
                          ]
                        : [];
                })
                .sort(drifSort),
        })),
    };
};
