package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation;

import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath.calculateDrifValue;
import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath.power;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_SIZE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.DrifTemplate;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.*;

/** Calculates raw counts, values, power, penalties, and capacity utilization. */
@RequiredArgsConstructor
final class OptimizationMetricsCalculator {

    private static final DRIF_BONUS_TYPE[] TYPES = DRIF_BONUS_TYPE.values();
    private static final DRIF_SIZE[] SIZES = DRIF_SIZE.values();
    private final EquipmentRulesRegistry rules;

    Metrics calculate(BuildState state, OptimizationContext context) {
        MetricAccumulator accumulator = new MetricAccumulator();
        for (SlotContext slot : context.slots()) {
            accumulateSlot(state, slot, context, accumulator);
        }
        return accumulator.toMetrics(rules);
    }

    private void accumulateSlot(
            BuildState state,
            SlotContext slot,
            OptimizationContext context,
            MetricAccumulator accumulator) {
        List<Placement> placements = state.slots().getOrDefault(slot.key(), List.of());
        int usedPower = 0;
        int slotNumber = ++accumulator.slotNumber;
        for (Placement placement : placements) {
            if (placement == null || placement.drif() == null) continue;
            DRIF_BONUS_TYPE type = placement.drif().getBonusType();
            int typeIndex = type.ordinal();
            double value =
                    drifValue(placement.drif(), placement.level(), context)
                            * (1.0 + slot.drifBonus());

            accumulator.addSearchValue(typeIndex, placement.drif().getSize(), value);
            if (accumulator.lastSeenSlot[typeIndex] == slotNumber) continue;
            accumulator.lastSeenSlot[typeIndex] = slotNumber;
            if (!slot.special()) {
                int placementPower = power(placement.drif(), placement.level());
                usedPower += placementPower;
                accumulator.totalPower += placementPower;
            }
            accumulator.addUniqueValue(typeIndex, value);
        }
        if (!slot.special()) {
            accumulator.usedCapacity += Math.min(usedPower, slot.capacity());
            accumulator.totalCapacity += slot.capacity();
            accumulator.overflowPower += Math.max(0, usedPower - slot.capacity());
        }
    }

    double drifValue(DrifTemplate drif, int level, OptimizationContext context) {
        DrifLevelKey key = context.calculatorSession().drifLevelKey(drif.getId(), level);
        Double cached = context.drifValueCache().get(key);
        if (cached != null) return cached;
        double value = calculateDrifValue(drif, level);
        context.drifValueCache().put(key, value);
        return value;
    }

    /** Primitive accumulation; materialize the lookup maps only once per evaluated state. */
    private static final class MetricAccumulator {
        private final int[] counts = new int[TYPES.length];
        private final double[] rawValues = new double[TYPES.length];
        private final int[] searchCounts = new int[TYPES.length];
        private final int[] sizeCounts = new int[TYPES.length * SIZES.length];
        private final double[] searchRawValues = new double[TYPES.length];
        private final int[] lastSeenSlot = new int[TYPES.length];
        // Preserve the original encounter order of floating-point penalty additions.
        private final int[] uniqueOrder = new int[TYPES.length];
        private int uniqueTypes;
        private int slotNumber;
        private int totalPower;
        private int overflowPower;
        private int usedCapacity;
        private int totalCapacity;

        private void addUniqueValue(int type, double value) {
            if (counts[type]++ == 0) {
                rawValues[type] = value;
                uniqueOrder[uniqueTypes++] = type;
            } else {
                rawValues[type] += value;
            }
        }

        private void addSearchValue(int type, DRIF_SIZE size, double value) {
            if (searchCounts[type]++ == 0) searchRawValues[type] = value;
            else searchRawValues[type] += value;
            sizeCounts[type * SIZES.length + size.ordinal()]++;
        }

        private Metrics toMetrics(EquipmentRulesRegistry rules) {
            Map<DRIF_BONUS_TYPE, Integer> unique = new EnumMap<>(DRIF_BONUS_TYPE.class);
            Map<DRIF_BONUS_TYPE, Integer> search = new EnumMap<>(DRIF_BONUS_TYPE.class);
            Map<DRIF_BONUS_TYPE, Map<DRIF_SIZE, Integer>> sizes =
                    new EnumMap<>(DRIF_BONUS_TYPE.class);
            Map<DRIF_BONUS_TYPE, Double> searchValues = new EnumMap<>(DRIF_BONUS_TYPE.class);
            for (int type = 0; type < TYPES.length; type++) {
                if (counts[type] > 0) unique.put(TYPES[type], counts[type]);
                if (searchCounts[type] == 0) continue;
                search.put(TYPES[type], searchCounts[type]);
                searchValues.put(
                        TYPES[type],
                        searchRawValues[type] * rules.getDrifPenalty(searchCounts[type]));
                Map<DRIF_SIZE, Integer> bySize = new EnumMap<>(DRIF_SIZE.class);
                for (int size = 0; size < SIZES.length; size++) {
                    int count = sizeCounts[type * SIZES.length + size];
                    if (count > 0) bySize.put(SIZES[size], count);
                }
                sizes.put(TYPES[type], bySize);
            }
            double loss = 0.0;
            for (int i = 0; i < uniqueTypes; i++) {
                int type = uniqueOrder[i];
                loss += Math.abs(rawValues[type]) * (1.0 - rules.getDrifPenalty(counts[type]));
            }
            double utilization = totalCapacity > 0 ? (double) usedCapacity / totalCapacity : 0.0;
            return new Metrics(
                    unique,
                    search,
                    sizes,
                    searchValues,
                    totalPower,
                    overflowPower,
                    utilization,
                    loss);
        }
    }
}
