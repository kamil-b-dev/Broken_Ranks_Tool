package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.search.neighborhood;

import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath.*;
import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.OptimizationRequestConstraints.*;

import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Random;
import lombok.RequiredArgsConstructor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.DrifTemplate;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation.OptimizationStateEvaluator;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.*;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.result.OptimizationResultAssembler;

/**
 * Bounded, deterministic seeded walks through coordinated socket changes. Intermediate
 * states may miss user targets; only valid, calculator-verified improvements can become
 * the incumbent. This is intentionally a search heuristic, not a proof of optimality.
 */
@RequiredArgsConstructor
final class OptimizationCoordinatedSearch {
    private static final int RESTARTS = 4;
    private static final int STATES_PER_RESTART = 25_000;
    private final EquipmentRulesRegistry rules;
    private final OptimizationStateEvaluator evaluator;
    private final OptimizationActualStateComparator comparator;
    private final OptimizationResultAssembler assembler;
    private final OptimizationNeighborhoodSupport support;

    boolean applicable(OptimizationContext context) {
        return context.slots().stream().filter(SlotContext::optimizable).count() >= 8
                && context.request().getPriorities().keySet().stream()
                                .filter(
                                        type ->
                                                isForcedTarget(type, context.request())
                                                        || isMaximized(type, context.request()))
                                .count()
                        >= 4
                && !context.request().isForceMaximizationByDrifBonus();
    }

    int budget() {
        return RESTARTS * STATES_PER_RESTART;
    }

    BuildState improve(
            BuildState seed,
            OptimizationContext context,
            OptimizationNeighborhoodSearchControl control) {
        List<SlotContext> slots =
                context.slots().stream()
                        .filter(SlotContext::optimizable)
                        .filter(slot -> !support.isSlotLocked(slot, context))
                        .filter(slot -> !slot.candidates().isEmpty())
                        .toList();
        if (slots.size() < 2) return seed;
        Random random = new Random(0x5EEDCAFE);
        BuildState best = seed;
        for (int restart = 0; restart < RESTARTS && !control.exhausted(); restart++) {
            BuildState current = restart % 2 == 0 ? best : seed;
            double emphasis = 60.0 * (restart + 1);
            double currentCost = cost(evaluator.quality(current, context), emphasis);
            for (int step = 0; step < STATES_PER_RESTART && control.tryConsume(); step++) {
                BuildState trial = propose(current, slots, random);
                if (trial == null) continue;
                Quality quality = evaluator.quality(trial, context);
                double nextCost = cost(quality, emphasis);
                double temperature = 200.0 * Math.pow(0.002, (double) step / STATES_PER_RESTART);
                if (nextCost <= currentCost
                        || random.nextDouble() < Math.exp((currentCost - nextCost) / temperature)) {
                    current = trial;
                    currentCost = nextCost;
                }
                if (quality.hardViolations() == 0
                        && evaluator.isBetterState(trial, best, context)
                        && assembler.validateFinalResult(trial, context) == null
                        && comparator.isBetter(trial, best, context)) {
                    best = trial;
                    control.rememberEvaluated(best);
                }
            }
        }
        return best;
    }

    /** Guides exploration only; the existing lexicographic policy decides every published result. */
    private double cost(Quality q, double emphasis) {
        return 600.0 * q.hardViolations()
                + q.forcedCapDeficit()
                - emphasis * q.maximizedUtility()
                - 0.015 * q.weightedUtility()
                + 0.03 * q.penaltyLoss()
                + 0.001 * q.forcedCapExcess();
    }

    private BuildState propose(BuildState state, List<SlotContext> slots, Random random) {
        SlotContext first = slots.get(random.nextInt(slots.size()));
        int firstIndex = random.nextInt(first.maxDrifs());
        Placement old = state.slots().get(first.key()).get(firstIndex);
        if (!support.isMovable(old, first, firstIndex)) return null;
        BuildState trial = state.copy();
        int mutation = random.nextInt(10);
        if (mutation < 5) {
            SlotContext second = slots.get(random.nextInt(slots.size()));
            if (second.key().equals(first.key())) return null;
            int secondIndex = random.nextInt(second.maxDrifs());
            Placement other = state.slots().get(second.key()).get(secondIndex);
            if (!support.isMovable(other, second, secondIndex) || (old == null && other == null))
                return null;
            Placement incoming = moveTo(other, first);
            Placement outgoing = moveTo(old, second);
            if ((other != null && incoming == null) || (old != null && outgoing == null))
                return null;
            trial.setPlacement(first.key(), firstIndex, incoming);
            trial.setPlacement(second.key(), secondIndex, outgoing);
            if (!repack(trial, first, random) || !repack(trial, second, random)) return null;
            if (!validSlot(trial, first) || !validSlot(trial, second)) return null;
        } else if (mutation < 8) {
            DrifTemplate candidate =
                    first.candidates().get(random.nextInt(first.candidates().size()));
            if (mutation == 7 && old != null && random.nextBoolean()) {
                trial.setPlacement(first.key(), firstIndex, null);
            } else {
                trial.setPlacement(
                        first.key(),
                        firstIndex,
                        new Placement(
                                candidate, Math.min(6, candidate.getSize().getMaxLevel()), false));
            }
            if (!repack(trial, first, random) || !validSlot(trial, first)) return null;
        } else {
            if (old == null || !repack(trial, first, random) || !validSlot(trial, first))
                return null;
        }
        // Elemental damage may only appear once globally; do not generate illegal combinations.
        long elements =
                trial.slots().values().stream()
                        .flatMap(List::stream)
                        .filter(p -> p != null && rules.isElementalDamage(p.drif().getBonusType()))
                        .count();
        return elements <= 1 && !trial.signature().equals(state.signature()) ? trial : null;
    }

    private Placement moveTo(Placement placement, SlotContext destination) {
        if (placement == null) return null;
        return destination.candidates().stream()
                .filter(drif -> drif.getId().equals(placement.drif().getId()))
                .findFirst()
                .map(drif -> new Placement(drif, placement.level(), false))
                .orElse(null);
    }

    /**
     * Redistribute capacity for the whole item, not just the changed socket.
     * Locked placements retain their exact size and level.
     */
    private boolean repack(BuildState state, SlotContext slot, Random random) {
        List<Placement> stones = state.slots().get(slot.key());
        List<Integer> indices = new ArrayList<>();
        for (int index = 0; index < slot.maxDrifs(); index++) {
            Placement p = stones.get(index);
            if (p == null || !support.isMovable(p, slot, index)) continue;
            indices.add(index);
            state.setPlacement(slot.key(), index, new Placement(p.drif(), 6, false));
        }
        if (!fitsCapacity(stones, slot)) return false;
        Collections.shuffle(indices, random);
        for (int index : indices) {
            Placement p = stones.get(index);
            int highest =
                    highestLevelForPower(
                            p.drif(), slot.capacity() - usedPowerExcept(stones, index));
            int level = Math.min(highest, p.drif().getSize().getMaxLevel());
            state.setPlacement(slot.key(), index, new Placement(p.drif(), level, false));
        }
        return fitsCapacity(stones, slot);
    }

    private boolean validSlot(BuildState state, SlotContext slot) {
        EnumSet<DRIF_BONUS_TYPE> unique = EnumSet.noneOf(DRIF_BONUS_TYPE.class);
        return fitsCapacity(state.slots().get(slot.key()), slot)
                && state.slots().get(slot.key()).stream()
                        .filter(p -> p != null)
                        .allMatch(p -> unique.add(p.drif().getBonusType()));
    }
}
