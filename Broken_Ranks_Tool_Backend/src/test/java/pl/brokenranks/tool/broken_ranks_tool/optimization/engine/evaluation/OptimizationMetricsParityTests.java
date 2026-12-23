package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.OptimizationEngineFixture.*;
import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath.*;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.api.Test;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.DrifTemplate;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.*;

class OptimizationMetricsParityTests {
    @Test
    void primitiveMetricsMatchOriginalOrderedAggregationBitForBit() {
        var types =
                List.of(
                        DRIF_BONUS_TYPE.DAMAGE_MAGIC,
                        DRIF_BONUS_TYPE.MANA_USAGE_REDUCTION,
                        DRIF_BONUS_TYPE.CRITICAL_CHANCE);
        List<DrifTemplate> catalog = new ArrayList<>();
        long id = 1;
        for (var type : types) {
            for (var size : DRIF_SIZE.values()) {
                var stone = drif(id++, type);
                stone.setSize(size);
                stone.setBaseValue(type == DRIF_BONUS_TYPE.MANA_USAGE_REDUCTION ? "-1.2%" : "1.2%");
                stone.setIncrement(type == DRIF_BONUS_TYPE.MANA_USAGE_REDUCTION ? "-0.3%" : "0.3%");
                catalog.add(stone);
            }
        }
        var templates = catalog.toArray(DrifTemplate[]::new);
        var context =
                context(
                        request(types.toArray(DRIF_BONUS_TYPE[]::new)),
                        slot("weapon", 36, 3, 0.75, false, Set.of(), templates),
                        slot("armor", 32, 3, 0.15, false, Set.of(), templates),
                        slot("helmet", 12, 3, 0.3, false, Set.of(), templates),
                        slot("ring1", 36, 3, 0.3, false, Set.of(), templates),
                        slot("ring2", 0, 3, 0.5, true, Set.of(), templates));
        var rules = new EquipmentRulesRegistry();
        var calculator = new OptimizationMetricsCalculator(rules);
        Random random = new Random(9327);
        for (int iteration = 0; iteration < 128; iteration++) {
            BuildState state = new BuildState();
            for (var slot : context.slots()) {
                List<Placement> placements = new ArrayList<>();
                for (int i = 0; i < 3; i++) {
                    var stone = templates[random.nextInt(templates.length)];
                    placements.add(
                            random.nextInt(5) == 0
                                    ? null
                                    : new Placement(
                                            stone,
                                            1 + random.nextInt(stone.getSize().getMaxLevel()),
                                            false));
                }
                state.putSlot(slot.key(), placements);
            }
            assertEquals(reference(state, context, rules), calculator.calculate(state, context));
        }
    }

    @Test
    void drifValueCacheReusesLevelKeysWithinOneCalculatorSession() {
        var session = new OptimizationCalculatorSession();
        assertSame(session.drifLevelKey(123L, 21), session.drifLevelKey(123L, 21));
        assertEquals(new DrifLevelKey(123L, 6), session.drifLevelKey(123L, 6));
    }

    // Intentionally keeps the pre-optimization ordered-map arithmetic as a parity oracle.
    private Metrics reference(
            BuildState state, OptimizationContext context, EquipmentRulesRegistry rules) {
        Map<DRIF_BONUS_TYPE, Integer> counts = new LinkedHashMap<>();
        Map<DRIF_BONUS_TYPE, Double> raw = new LinkedHashMap<>();
        Map<DRIF_BONUS_TYPE, Integer> searchCounts = new LinkedHashMap<>();
        Map<DRIF_BONUS_TYPE, Map<DRIF_SIZE, Integer>> sizes = new LinkedHashMap<>();
        Map<DRIF_BONUS_TYPE, Double> searchRaw = new LinkedHashMap<>();
        int total = 0, overflow = 0, usedCapacity = 0, totalCapacity = 0;
        for (var slot : context.slots()) {
            Set<DRIF_BONUS_TYPE> unique = new HashSet<>();
            int used = 0;
            for (var p : state.slots().get(slot.key())) {
                if (p == null) continue;
                var type = p.drif().getBonusType();
                double value = calculateDrifValue(p.drif(), p.level()) * (1.0 + slot.drifBonus());
                searchCounts.merge(type, 1, Integer::sum);
                sizes.computeIfAbsent(type, ignored -> new LinkedHashMap<>())
                        .merge(p.drif().getSize(), 1, Integer::sum);
                searchRaw.merge(type, value, Double::sum);
                if (!unique.add(type)) continue;
                if (!slot.special()) {
                    int power = power(p.drif(), p.level());
                    used += power;
                    total += power;
                }
                counts.merge(type, 1, Integer::sum);
                raw.merge(type, value, Double::sum);
            }
            if (!slot.special()) {
                usedCapacity += Math.min(used, slot.capacity());
                totalCapacity += slot.capacity();
                overflow += Math.max(0, used - slot.capacity());
            }
        }
        Map<DRIF_BONUS_TYPE, Double> values = new LinkedHashMap<>();
        searchRaw.forEach(
                (type, value) ->
                        values.put(type, value * rules.getDrifPenalty(searchCounts.get(type))));
        double loss = 0;
        for (var entry : raw.entrySet())
            loss +=
                    Math.abs(entry.getValue())
                            * (1.0 - rules.getDrifPenalty(counts.get(entry.getKey())));
        return new Metrics(
                counts,
                searchCounts,
                sizes,
                values,
                total,
                overflow,
                totalCapacity == 0 ? 0.0 : (double) usedCapacity / totalCapacity,
                loss);
    }
}
