package pl.brokenranks.tool.broken_ranks_tool.optimization.reorganization;

import static pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath.usedPower;

import java.util.*;
import lombok.RequiredArgsConstructor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.DrifPowerRules;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation.OptimizationStateEvaluator;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.*;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.result.OptimizationResultAssembler;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.OptimizationDrifSizeConstraints;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.OptimizationRequestConstraints;
import pl.brokenranks.tool.broken_ranks_tool.optimization.reorganization.OwnedDrifPool.Stone;

/** Validates the owned-stone supply, candidate placements, protections and final inventory. */
@RequiredArgsConstructor
final class OwnedDrifConstraints {
    private final EquipmentPlacementRules placementRules;
    private final OptimizationStateEvaluator evaluator;
    private final OptimizationResultAssembler assembler;

    String validateSupply(OptimizationContext context) {
        String upgradeError = ReorganizationTaskRules.validateUpgrade(context, placementRules);
        if (upgradeError != null) return upgradeError;
        OwnedDrifPool pool = new OwnedDrifPool(context);
        var options = context.request().getReorganization();
        if (options != null
                && options.getTask()
                        == pl.brokenranks.tool.broken_ranks_tool.optimization.dto
                                .ReorganizationOptions.Task.ARRANGE
                && evaluator.globalCount(pool.fixed, options.getGoal(), context) == 0
                && pool.sources.stream()
                        .noneMatch(
                                source ->
                                        context.drifs()
                                                        .get(source.stone().templateId())
                                                        .getBonusType()
                                                == options.getGoal()))
            return "Wybierz mod z posiadanej puli drifów.";
        for (var entry :
                OptimizationRequestConstraints.safeQuantities(context.request()).entrySet()) {
            int count =
                    evaluator.globalCount(pool.fixed, entry.getKey(), context)
                            + pool.sources.stream()
                                    .mapToInt(
                                            source ->
                                                    context.drifs()
                                                                            .get(
                                                                                    source.stone()
                                                                                            .templateId())
                                                                            .getBonusType()
                                                                    == entry.getKey()
                                                            ? 1
                                                            : 0)
                                    .sum();
            if (count < entry.getValue().getMin())
                return "Posiadana pula zawiera za mało drifów dla minimum: "
                        + entry.getKey().getDescription()
                        + ".";
        }
        if (context.request().getDrifSizeQuantities() != null) {
            for (var bonus : context.request().getDrifSizeQuantities().entrySet()) {
                for (var size : bonus.getValue().entrySet()) {
                    int count =
                            evaluator.sizeCount(pool.fixed, bonus.getKey(), size.getKey(), context)
                                    + pool.sources.stream()
                                            .mapToInt(
                                                    source -> {
                                                        var drif =
                                                                context.drifs()
                                                                        .get(
                                                                                source.stone()
                                                                                        .templateId());
                                                        return drif.getBonusType() == bonus.getKey()
                                                                        && drif.getSize()
                                                                                == size.getKey()
                                                                ? 1
                                                                : 0;
                                                    })
                                            .sum();
                    if (count < size.getValue().getMin())
                        return "Posiadana pula zawiera za mało drifów rozmiaru "
                                + size.getKey()
                                + " dla: "
                                + bonus.getKey().getDescription()
                                + ".";
                }
            }
        }
        return null;
    }

    boolean fits(Stone stone, SlotContext slot, OptimizationContext context) {
        var drif = context.drifs().get(stone.templateId());
        return placementRules.isValidDrifSizeForTier(drif, slot.item())
                && placementRules.isElementalDrifPositionValid(drif, slot.key())
                && DrifPowerRules.power(drif.getBonusType().getBasePower(), stone.level())
                        <= availableCapacity(slot, context);
    }

    boolean validSlot(BuildState state, SlotContext slot, OptimizationContext context) {
        if (slot.special()) return true;
        List<Placement> placements = state.slots().get(slot.key());
        if (usedPower(placements) > availableCapacity(slot, context)) return false;
        var reservation =
                context.request().getReorganization() == null
                        ? null
                        : context.request().getReorganization().getReservation();
        if (reservation != null
                && slot.key().equals(reservation.getSlotKey())
                && placements.stream().filter(Objects::nonNull).count()
                        > slot.maxDrifs() - reservation.getFreeSockets()) return false;
        Set<DRIF_BONUS_TYPE> bonuses = new HashSet<>();
        int elemental = 0;
        for (Placement placement : placements) {
            if (placement == null) continue;
            if (!fits(Stone.of(placement), slot, context)
                    || !bonuses.add(placement.drif().getBonusType())) return false;
            if (placementRules.isElementalDamage(placement.drif().getBonusType())
                    && ++elemental > 1) return false;
        }
        return true;
    }

    boolean withinMaximums(BuildState state, OptimizationContext context) {
        for (var entry :
                OptimizationRequestConstraints.safeQuantities(context.request()).entrySet())
            if (evaluator.globalCount(state, entry.getKey(), context) > entry.getValue().getMax())
                return false;
        if (context.request().getDrifSizeQuantities() != null)
            for (var bonus : context.request().getDrifSizeQuantities().entrySet())
                for (var size : bonus.getValue().entrySet())
                    if (evaluator.sizeCount(state, bonus.getKey(), size.getKey(), context)
                            > OptimizationDrifSizeConstraints.maximum(
                                    bonus.getKey(), size.getKey(), context)) return false;
        return true;
    }

    boolean valid(BuildState state, OwnedDrifPool pool, OptimizationContext context) {
        if (missingRequired(state, pool) != 0
                || pool.missingTargeted(state) != 0
                || pool.available(state).values().stream().anyMatch(count -> count < 0)
                || !inventoryFits(state, context)
                || assembler.validateFinalResult(state, context) != null
                || context.slots().stream().anyMatch(slot -> !validSlot(state, slot, context)))
            return false;
        var options = context.request().getReorganization();
        if (ReorganizationTaskRules.operational(options)
                && pool.movementCost(state) > options.getMaxMoves()) return false;
        for (var entry : pool.minimums.entrySet())
            if (assembler.actualValue(state, entry.getKey(), context) + 0.000001 < entry.getValue())
                return false;
        return true;
    }

    private int availableCapacity(SlotContext slot, OptimizationContext context) {
        var options = context.request().getReorganization();
        var reservation = options == null ? null : options.getReservation();
        return slot.capacity()
                - (reservation != null && slot.key().equals(reservation.getSlotKey())
                        ? reservation.getFreeCapacity()
                        : 0);
    }

    int missingRequired(BuildState state, OwnedDrifPool pool) {
        Map<Stone, Integer> remaining = pool.available(state);
        return pool.required.entrySet().stream()
                .mapToInt(
                        entry ->
                                Math.max(
                                        0,
                                        entry.getValue()
                                                - pool.supply.get(entry.getKey())
                                                + remaining.getOrDefault(entry.getKey(), 0)))
                .sum();
    }

    void prepareProtections(OwnedDrifPool pool, OptimizationContext context) {
        var options = context.request().getReorganization();
        if (options == null) return;
        Set<DRIF_BONUS_TYPE> present = EnumSet.noneOf(DRIF_BONUS_TYPE.class);
        pool.baseline
                .slots()
                .values()
                .forEach(
                        placements ->
                                placements.forEach(
                                        placement -> {
                                            if (placement != null)
                                                present.add(placement.drif().getBonusType());
                                        }));
        if (options.getProtectedModifiers() != null)
            present.addAll(options.getProtectedModifiers().keySet());
        for (DRIF_BONUS_TYPE type : present) {
            if (type == options.getGoal() && !ReorganizationTaskRules.operational(options))
                continue;
            var protection =
                    options.getProtectedModifiers() == null
                            ? null
                            : options.getProtectedModifiers().get(type);
            if (protection != null && !protection.isEnabled()) continue;
            double value = assembler.actualValue(pool.baseline, type, context);
            if (type.getMaxCap() != null) value = Math.min(value, Math.abs(type.getMaxCap()));
            pool.minimums.put(
                    type, Math.max(0, value - (protection == null ? 0 : protection.getLoss())));
        }
    }

    private boolean inventoryFits(BuildState state, OptimizationContext context) {
        Integer backpackSlots = context.request().getBackpackSlotCount();
        if (backpackSlots == null) return true;
        int originalCount = 0;
        int finalCount = 0;
        for (SlotContext slot : context.slots()) {
            if (slot.special()
                    || context.request().getLockedSlots() != null
                            && context.request().getLockedSlots().contains(slot.key())) continue;
            List<Long> ids =
                    slot.original().getDrifIds() == null ? List.of() : slot.original().getDrifIds();
            List<Placement> placements = state.slots().get(slot.key());
            for (int index = 0; index < slot.maxDrifs(); index++) {
                if (slot.lockedIndices().contains(index)) continue;
                if (index < ids.size() && ids.get(index) != null) originalCount++;
                if (index < placements.size() && placements.get(index) != null) finalCount++;
            }
        }
        return backpackSlots + originalCount - finalCount <= 200;
    }
}
