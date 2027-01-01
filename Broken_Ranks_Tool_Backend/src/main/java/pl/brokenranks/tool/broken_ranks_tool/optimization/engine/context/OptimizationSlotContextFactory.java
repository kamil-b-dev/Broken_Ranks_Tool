package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.context;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.RARITY;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.ModifierValueRules;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.DrifTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.ItemTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.processor.ItemStatProcessor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.UpgradeLevelPolicy;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationMode;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationRequest;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.SlotContext;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.DrifOptimizationMath;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.rules.OptimizationDrifSizeConstraints;

/** Converts request slots and templates into search-ready slot contexts. */
@RequiredArgsConstructor
final class OptimizationSlotContextFactory {
    private final EquipmentPlacementRules placementRules;
    private final UpgradeLevelPolicy levelPolicy;
    private final ItemStatProcessor itemStatProcessor;

    List<SlotContext> createAll(
            OptimizationRequest request,
            Map<Long, ItemTemplate> items,
            Map<Long, DrifTemplate> drifs) {
        List<SlotContext> slots =
                request.getOriginalSlots().entrySet().stream()
                        .sorted(Map.Entry.comparingByKey())
                        .map(entry -> create(entry, request, items, drifs))
                        .filter(Objects::nonNull)
                        .collect(Collectors.toCollection(ArrayList::new));
        slots.sort(
                Comparator.comparingDouble(SlotContext::drifBonus)
                        .reversed()
                        .thenComparing(SlotContext::key));
        return slots;
    }

    private SlotContext create(
            Map.Entry<String, EquipmentRequest.SlotData> entry,
            OptimizationRequest request,
            Map<Long, ItemTemplate> items,
            Map<Long, DrifTemplate> drifs) {
        EquipmentRequest.SlotData data = entry.getValue();
        if (data == null || data.getItemId() == null) return null;
        ItemTemplate item = items.get(data.getItemId());
        if (item == null || !placementRules.isValidItem(item, entry.getKey())) return null;
        int stars = data.getItemStars() == null ? 1 : data.getItemStars();
        boolean special = item.getRarity() == RARITY.EPIC || item.getRarity() == RARITY.SET;
        Set<Integer> locks =
                request.getLockedDrifs() == null
                        ? Set.of()
                        : request.getLockedDrifs().getOrDefault(entry.getKey(), Set.of());
        return new SlotContext(
                entry.getKey(),
                data,
                item,
                levelPolicy.calculateItemCapacity(item, stars),
                special ? 0 : placementRules.maxDrifs(item, stars),
                itemStatProcessor.calculateFinalDrifMod(item, stars),
                special
                        ? new ArrayList<>()
                        : candidates(
                                entry.getKey(),
                                item,
                                levelPolicy.calculateItemCapacity(item, stars),
                                request,
                                drifs),
                locks,
                special);
    }

    private List<DrifTemplate> candidates(
            String slot,
            ItemTemplate item,
            int capacity,
            OptimizationRequest request,
            Map<Long, DrifTemplate> drifs) {
        List<DrifTemplate> eligible =
                drifs.values().stream()
                        .filter(placementRules::isValidDrif)
                        .filter(drif -> placementRules.isValidDrifSizeForTier(drif, item))
                        .filter(drif -> placementRules.isElementalDrifPositionValid(drif, slot))
                        .filter(drif -> request.getPriorities().containsKey(drif.getBonusType()))
                        .filter(
                                drif ->
                                        OptimizationDrifSizeConstraints.maximum(
                                                        drif.getBonusType(),
                                                        drif.getSize(),
                                                        request)
                                                > 0)
                        .collect(
                                Collectors.toMap(
                                        drif ->
                                                drif.getBonusType().name()
                                                        + ":"
                                                        + drif.getSize().name(),
                                        Function.identity(),
                                        (left, right) -> preferMoreValuable(left, right, capacity),
                                        java.util.LinkedHashMap::new))
                        .values()
                        .stream()
                        .sorted(
                                Comparator.comparing(
                                                (DrifTemplate drif) ->
                                                        request.getPriorities()
                                                                .getOrDefault(
                                                                        drif.getBonusType(), 0),
                                                Comparator.reverseOrder())
                                        .thenComparing(drif -> drif.getBonusType().name())
                                        .thenComparing(DrifTemplate::getId))
                        .collect(Collectors.toCollection(ArrayList::new));
        if (request.getMode() != OptimizationMode.BUILD_FROM_SCRATCH || request.isBackpackOnly())
            return eligible;

        // A larger freely obtainable drif costs the same power at the same level.
        // Keep smaller sizes if a user-defined size range may require them, or if
        // a future catalogue contains a larger but weaker template.
        return eligible.stream()
                .filter(drif -> !dominatedSize(drif, eligible, request))
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private boolean dominatedSize(
            DrifTemplate drif, List<DrifTemplate> eligible, OptimizationRequest request) {
        if (!OptimizationDrifSizeConstraints.ranges(drif.getBonusType(), request).isEmpty()) {
            return false;
        }
        return eligible.stream()
                .anyMatch(
                        larger ->
                                larger.getBonusType() == drif.getBonusType()
                                        && larger.getSize().ordinal() > drif.getSize().ordinal()
                                        && java.util.stream.IntStream.rangeClosed(
                                                        1, drif.getSize().getMaxLevel())
                                                .allMatch(
                                                        level ->
                                                                directedValue(larger, level)
                                                                        >= directedValue(
                                                                                drif, level)));
    }

    private double directedValue(DrifTemplate drif, int level) {
        return ModifierValueRules.directed(
                drif.getBonusType(), DrifOptimizationMath.calculateDrifValue(drif, level));
    }

    private DrifTemplate preferMoreValuable(
            DrifTemplate left, DrifTemplate right, int availablePower) {
        int leftLevel = DrifOptimizationMath.highestLevelForPower(left, availablePower);
        int rightLevel = DrifOptimizationMath.highestLevelForPower(right, availablePower);
        int comparison =
                Double.compare(
                        DrifOptimizationMath.calculateDrifValue(left, leftLevel),
                        DrifOptimizationMath.calculateDrifValue(right, rightLevel));
        if (comparison == 0) {
            comparison = Integer.compare(leftLevel, rightLevel);
        }
        return comparison == 0
                ? (left.getId() <= right.getId() ? left : right)
                : (comparison > 0 ? left : right);
    }
}
