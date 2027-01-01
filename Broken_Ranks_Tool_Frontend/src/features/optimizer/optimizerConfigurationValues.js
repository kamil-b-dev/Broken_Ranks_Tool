import {
    DEFAULT_SIMPLE_ASPECTS,
    SIMPLE_ASPECTS,
    SIMPLE_IMPORTANCE,
} from "./simple-profile/simpleProfileDefinitions";

export const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const DRIF_SIZES = ["SUBDRIF", "BIDRIF", "MAGNIDRIF", "ARCYDRIF"];
const SIMPLE_ASPECT_VALUES = new Set(SIMPLE_ASPECTS.map(({ key }) => key));
const SIMPLE_IMPORTANCE_VALUES = new Set(SIMPLE_IMPORTANCE.map(({ value }) => value));

export const normalizeSimpleAspects = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { ...DEFAULT_SIMPLE_ASPECTS };
    }
    const normalized = Object.fromEntries(
        Object.entries(value).filter(
            ([aspect, importance]) =>
                SIMPLE_ASPECT_VALUES.has(aspect) && SIMPLE_IMPORTANCE_VALUES.has(importance)
        )
    );
    return Object.keys(normalized).length > 0 ? normalized : { ...DEFAULT_SIMPLE_ASPECTS };
};

export const normalizeSizeRanges = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
        DRIF_SIZES.flatMap((size) => {
            const range = value[size];
            if (!range || typeof range !== "object") return [];
            const min = clamp(Math.trunc(Number(range.min)) || 0, 0, 12);
            const max = clamp(Math.trunc(Number(range.max)) || 0, min, 12);
            return [[size, { min, max }]];
        })
    );
};
