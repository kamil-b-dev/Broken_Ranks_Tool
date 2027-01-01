import { normalizeSimpleOptions, normalizeSimpleProfile } from "./simpleProfileDefinitions";

export const SIMPLE_MIGRATION_NOTICE =
    "Wczytano dawną konfigurację prostą. Sprawdź priorytety i limity przed uruchomieniem; preferowana liczba drifów nie jest już osobną opcją.";

export const SIMPLE_MIGRATION_RETAINED_NOTICE =
    "Wczytano dawną konfigurację prostą. Zachowano zapisane własne priorytety oraz dane dawnego profilu w pliku konfiguracji.";

const legacyProfiles = [
    "MAGICAL",
    "MAGICAL_MENTAL",
    "MAGICAL_RANGED",
    "PHYSICAL_MELEE",
    "PHYSICAL_RANGED",
];
const aspectWeights = { NORMAL: 0.75, IMPORTANT: 1, KEY: 1.3 };
const aspectNames = ["DAMAGE", "ACCURACY", "SURVIVABILITY", "RESOURCES", "RESISTANCE", "UTILITY"];

/** Retain original supported profile settings for safe export, even when own goals take precedence. */
export function normalizeLegacySimple(settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
    const profile = legacyProfiles.includes(settings.simpleProfile)
        ? settings.simpleProfile
        : normalizeSimpleProfile(settings.simpleProfile);
    return {
        simpleProfile: profile,
        simpleOptions: normalizeSimpleOptions(
            settings.simpleOptions,
            normalizeSimpleProfile(profile)
        ),
        simpleAspects: Object.fromEntries(
            Object.entries(settings.simpleAspects || {}).filter(
                ([key, value]) => aspectNames.includes(key) && Object.hasOwn(aspectWeights, value)
            )
        ),
    };
}

/** One-time migration only. Never used for new profiles or as an optimization formula.
 * Preserve old maximum quantities and exact/percentage goals without turning soft counts into
 * hard minima. Older aspect-only profiles are translated using their original weights. */
export function migrateLegacySimple(legacy) {
    const profile = legacy.simpleProfile;
    const options = legacy.simpleOptions;
    const goals = new Map();
    const add = (key, weight, max = 12, extra = {}) => {
        goals.set(key, {
            key,
            weight: Math.max(goals.get(key)?.weight ?? 0, weight),
            min: 0,
            max,
            maximize: true,
            ...extra,
        });
    };
    const exact = (key, weight) => add(key, weight, 1, { min: 1, maximize: false });
    const target = (key, weight, value, max = 12) =>
        add(key, weight, max, { forcePercentage: true, forcedPercentage: value, maximize: false });
    const magical = [
        "FIRE_MAGE",
        "DRUID",
        "VOODOO",
        "MAGICAL",
        "MAGICAL_MENTAL",
        "MAGICAL_RANGED",
    ].includes(profile);
    const damage = magical ? "DAMAGE_MAGIC" : "DAMAGE_PHYSICAL";
    const accuracy = ["ARCHER", "FIRE_MAGE", "MAGICAL_RANGED", "PHYSICAL_RANGED"].includes(profile)
        ? "HIT_CHANCE_RANGED"
        : ["MAGICAL", "MAGICAL_MENTAL", "DRUID", "VOODOO"].includes(profile)
          ? "HIT_CHANCE_MENTAL"
          : "HIT_CHANCE_MELEE";
    const resource = magical ? "MANA_USAGE_REDUCTION" : "STAMINA_USAGE_REDUCTION";
    if (legacyProfiles.includes(profile) && Object.keys(legacy.simpleAspects).length) {
        const aspects = {
            DAMAGE: [
                [damage, 30],
                ["CRITICAL_CHANCE", 22],
                ["DOUBLE_ATTACK_CHANCE", 18],
            ],
            ACCURACY: [
                [accuracy, 30],
                ["DOUBLE_HIT_ROLL_CHANCE", 18],
                ...(["MAGICAL", "MAGICAL_MENTAL"].includes(profile)
                    ? [["MENTAL_DEFENSE_REDUCTION", 17]]
                    : []),
            ],
            SURVIVABILITY: [
                ["DAMAGE_REDUCTION", 28],
                ["DODGE_CHANCE", 20],
                ["DOUBLE_DEFENSE_ROLL_CHANCE", 17],
                ["CRITICAL_DAMAGE_REDUCTION", 14],
            ],
            RESOURCES: [
                [resource, 25],
                ...(magical
                    ? [
                          ["MANA_REGEN", 20],
                          ["MANA_STEAL", 15],
                      ]
                    : [["STAMINA_REGEN", 20]]),
            ],
            RESISTANCE: [
                ["CC_PROTECTION", 22],
                ["PERCENTAGE_DAMAGE_REDUCTION", 18],
                ["PASIVE_DAMAGE_REDUCTION", 16],
            ],
            UTILITY: [
                ["DISPELL_CHANCE", 22],
                ["CRITICAL_DAMAGE_CHANCE_REDUCTION", 16],
            ],
        };
        for (const [aspect, importance] of Object.entries(legacy.simpleAspects))
            for (const [key, weight] of aspects[aspect])
                add(key, Math.min(30, Math.max(1, Math.round(weight * aspectWeights[importance]))));
        return [...goals.values()];
    }
    const profession = normalizeSimpleProfile(profile);
    const defensive = options.style === "DEFENSIVE";
    const knightOrDruid = ["KNIGHT", "DRUID"].includes(profession);
    add(damage, 30, options.damageDrifs);
    add(accuracy, 30, options.accuracyDrifs);
    add(resource, 29, profession === "DRUID" ? 2 : 1);
    target("CRITICAL_DAMAGE_CHANCE_REDUCTION", 29, 9.5, 1);
    add("CRITICAL_DAMAGE_REDUCTION", 27, 1);
    for (const key of [
        "DOUBLE_ATTACK_CHANCE",
        "CRITICAL_CHANCE",
        "DOUBLE_HIT_ROLL_CHANCE",
        "DAMAGE_REDUCTION",
    ])
        add(key, 24);
    if (["BARBARIAN", "SHEED"].includes(profession)) {
        const element =
            options.element === "NONE" && profession === "BARBARIAN" ? "FIRE" : options.element;
        if (element && element !== "NONE") add(`DAMAGE_${element}`, 22, 1);
    }
    if (profession === "VOODOO" || (profession === "DRUID" && !defensive))
        add("MENTAL_DEFENSE_REDUCTION", 28);
    if (knightOrDruid) {
        if (options.passiveDamageReduction) exact("PASIVE_DAMAGE_REDUCTION", defensive ? 28 : 18);
        if (defensive) target("DAMAGE_REDUCTION_CHANCE", 27, 45);
        else add("DAMAGE_REDUCTION_CHANCE", 17);
    }
    if (options.percentageDamageReduction) exact("PERCENTAGE_DAMAGE_REDUCTION", 20);
    if (!knightOrDruid && options.passiveDamageReduction) exact("PASIVE_DAMAGE_REDUCTION", 20);
    if (!knightOrDruid && options.damageReductionChance) add("DAMAGE_REDUCTION_CHANCE", 19);
    if (options.dodgeChance) add("DODGE_CHANCE", 18);
    return [...goals.values()];
}
