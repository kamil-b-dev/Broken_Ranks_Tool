import { describe, expect, it } from "vitest";
import {
    advisorModifiers,
    buildAdvisorConfiguration,
    selectedAdvisorGoal,
} from "./advisorConfiguration";
import {
    createOptimizerConfigPayload,
    parseOptimizerConfigPayload,
} from "../optimizerConfiguration";

const rules = {
    bonusTranslations: {
        CRITICAL_CHANCE: "Krytyk",
        MANA_USAGE_REDUCTION: "Zużycie many",
        DAMAGE_MAGIC: "Obrażenia",
    },
    drifBasePowers: { CRITICAL_CHANCE: 4, MANA_USAGE_REDUCTION: 2, DAMAGE_MAGIC: 3 },
    drifBonusCategories: {
        CRITICAL_CHANCE: "OFFENSIVE",
        MANA_USAGE_REDUCTION: "UTILITY",
        DAMAGE_MAGIC: "OFFENSIVE",
    },
};

describe("advisor configuration", () => {
    it("preserves purchase scope and explicitly limited benefit through export, import and request mapping", () => {
        const settings = {
            mode: "ADVISOR",
            advisorGoal: "DAMAGE_MAGIC",
            advisorPurchaseScope: "GOAL_AND_PROTECTED",
            advisorSearch: { targetMode: "VALUE", target: 30, limitBenefitToTarget: true },
        };
        const restored = parseOptimizerConfigPayload(
            createOptimizerConfigPayload([], settings),
            rules
        );
        expect(restored.advisorPurchaseScope).toBe("GOAL_AND_PROTECTED");
        expect(buildAdvisorConfiguration(restored, {}, rules).advisor).toMatchObject({
            purchaseScope: "GOAL_AND_PROTECTED",
            limitBenefitToTarget: true,
            targetValue: 30,
        });
        expect(
            buildAdvisorConfiguration(
                {
                    ...restored,
                    advisorSearch: { targetMode: "MAXIMIZE", limitBenefitToTarget: true },
                },
                {},
                rules
            ).advisor.limitBenefitToTarget
        ).toBe(false);
        const legacy = parseOptimizerConfigPayload(createOptimizerConfigPayload([], {}), rules);
        expect(legacy.advisorPurchaseScope).toBe("GOAL_ONLY");
        expect(legacy.advisorSearch.limitBenefitToTarget).toBe(false);
    });
    it("allows absent modifiers and preserves the sign of reductions", () => {
        const mods = advisorModifiers({ MANA_USAGE_REDUCTION: "-12,5%" }, rules);
        expect(mods.find(({ key }) => key === "DAMAGE_MAGIC").value).toBe(0);
        expect(mods.find(({ key }) => key === "DAMAGE_MAGIC").category).toBe("OFFENSIVE");
        expect(mods.find(({ key }) => key === "MANA_USAGE_REDUCTION").value).toBe(-12.5);
        expect(selectedAdvisorGoal(mods, "DAMAGE_MAGIC")).toBe("DAMAGE_MAGIC");
        expect(selectedAdvisorGoal(mods, "INVALID")).toBe("MANA_USAGE_REDUCTION");
    });
    it("sends relative protection and a separate target instead of frozen minima", () => {
        const config = buildAdvisorConfiguration(
            {
                advisorGoal: "DAMAGE_MAGIC",
                advisorSearch: { targetMode: "GAIN", target: "2,5" },
                advisorProtectedModifiers: { CRITICAL_CHANCE: { loss: "0.1" } },
            },
            { CRITICAL_CHANCE: "20%" },
            rules,
            { Moc: 100 }
        );
        expect(config).toMatchObject({
            priorities: { DAMAGE_MAGIC: 30 },
            characterStats: { Moc: 100 },
            advisor: {
                goal: "DAMAGE_MAGIC",
                targetGain: 2.5,
                protectedModifiers: { CRITICAL_CHANCE: { enabled: true, loss: 0.1 } },
                allowedChanges: { stars: true, drifs: false, items: false },
            },
        });
        expect(config.advisorScenarios).toBeUndefined();
        expect(config.forcedPercentageTargets).toBeUndefined();
    });
    it.each(["", "bad", -1, Infinity])("rejects invalid targets %s", (target) => {
        expect(() =>
            buildAdvisorConfiguration({ advisorSearch: { targetMode: "VALUE", target } }, {}, rules)
        ).toThrow();
    });
    it("rejects malformed protection rules without crashing on property access", () => {
        expect(() =>
            buildAdvisorConfiguration(
                { advisorProtectedModifiers: { CRITICAL_CHANCE: null } },
                {},
                rules
            )
        ).toThrow("Nieprawidłowa reguła ochrony modyfikatora.");
    });
    it("round trips the target and allowed purchase controls", () => {
        const settings = {
            mode: "ADVISOR",
            advisorGoal: "DAMAGE_MAGIC",
            advisorSearch: {
                strategy: "BEST_RESULT",
                targetMode: "VALUE",
                target: 30,
                timeBudgetMs: 6000,
                maxActions: 10,
            },
            advisorAllowedChanges: { drifs: true, drifUpgrades: true },
        };
        const restored = parseOptimizerConfigPayload(
            createOptimizerConfigPayload([], settings),
            rules
        );
        expect(restored).toMatchObject({
            advisorSearch: { ...settings.advisorSearch, timeBudgetMs: 4000 },
            advisorAllowedChanges: settings.advisorAllowedChanges,
        });
    });

    it("uses the fixed analysis budget for imported and requested settings", () => {
        const restored = parseOptimizerConfigPayload(
            createOptimizerConfigPayload([], {
                mode: "ADVISOR",
                advisorSearch: { timeBudgetMs: 2750 },
            }),
            rules
        );

        expect(restored.advisorSearch.timeBudgetMs).toBe(4000);
        expect(
            buildAdvisorConfiguration({ advisorSearch: { timeBudgetMs: 2750 } }, {}, rules).advisor
                .timeBudgetMs
        ).toBe(4000);
    });

    it("does not enable item purchases when an imported changes object omits them", () => {
        const restored = parseOptimizerConfigPayload(
            {
                format: "broken-ranks-tool-optimizer-config",
                version: 1,
                settings: { advisorAllowedChanges: { stars: true } },
                priorities: [],
            },
            rules
        );

        expect(restored.advisorAllowedChanges.items).toBe(false);
    });
});
