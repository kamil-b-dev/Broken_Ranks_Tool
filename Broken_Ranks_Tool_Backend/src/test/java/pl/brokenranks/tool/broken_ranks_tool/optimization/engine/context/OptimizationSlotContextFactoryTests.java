package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.context;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import org.junit.jupiter.api.Test;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.processor.ItemStatProcessor;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.*;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.OptimizationEngineFixture;

class OptimizationSlotContextFactoryTests {
    @Test
    void duplicateTemplatesChooseValueThenStableIdIndependentlyOfCatalogOrder() {
        var factory =
                new OptimizationSlotContextFactory(
                        new EquipmentPlacementRules(new EquipmentRulesRegistry()),
                        new UpgradeLevelPolicy(),
                        new ItemStatProcessor());
        var strong = OptimizationEngineFixture.drif(20, DRIF_BONUS_TYPE.CRITICAL_CHANCE);
        strong.setBaseValue("4%");
        var tie = OptimizationEngineFixture.drif(10, DRIF_BONUS_TYPE.CRITICAL_CHANCE);
        tie.setBaseValue("4%");
        var weak = OptimizationEngineFixture.drif(1, DRIF_BONUS_TYPE.CRITICAL_CHANCE);
        var item =
                ItemTemplate.builder()
                        .id(1L)
                        .category(ITEM_CATEGORY.HELMET)
                        .rarity(RARITY.RARE)
                        .tier("X")
                        .capacity(12)
                        .stats(Map.of())
                        .build();
        var slot = new EquipmentRequest.SlotData();
        slot.setItemId(1L);
        var request = OptimizationEngineFixture.request(DRIF_BONUS_TYPE.CRITICAL_CHANCE);
        request.setOriginalSlots(Map.of("helmet", slot));
        for (var order : List.of(List.of(weak, strong, tie), List.of(tie, strong, weak))) {
            var candidates = new LinkedHashMap<Long, DrifTemplate>();
            order.forEach(d -> candidates.put(d.getId(), d));
            var result = factory.createAll(request, Map.of(1L, item), candidates);
            assertEquals(
                    List.of(10L),
                    result.getFirst().candidates().stream().map(DrifTemplate::getId).toList());
            assertEquals(3, candidates.size());
        }
    }

    @Test
    void largestAllowedSizeDominatesEvenAtTheSameLowLevel() {
        var request = OptimizationEngineFixture.request(DRIF_BONUS_TYPE.DAMAGE_MAGIC);
        var candidates = sizeCandidates(DRIF_BONUS_TYPE.DAMAGE_MAGIC, false);
        assertEquals(List.of(DRIF_SIZE.ARCYDRIF), sizes(request, candidates, "X", 3));
        assertEquals(List.of(DRIF_SIZE.MAGNIDRIF), sizes(request, candidates, "VII", 3));
        assertEquals(List.of(DRIF_SIZE.BIDRIF), sizes(request, candidates, "IV", 3));
        assertEquals(List.of(DRIF_SIZE.SUBDRIF), sizes(request, candidates, "I", 3));
    }

    @Test
    void explicitSizeLimitsAndOwnedInventoryRetainSmallerChoices() {
        var type = DRIF_BONUS_TYPE.DAMAGE_MAGIC;
        var request = OptimizationEngineFixture.request(type);
        var candidates = sizeCandidates(type, false);
        request.setDrifSizeQuantities(
                Map.of(
                        type,
                        Map.of(
                                DRIF_SIZE.SUBDRIF,
                                new pl.brokenranks.tool.broken_ranks_tool.optimization.dto
                                        .OptimizationRequest.QuantityRange(1, 1))));
        assertEquals(List.of(DRIF_SIZE.values()), sizes(request, candidates, "X", 12));
        request.setDrifSizeQuantities(Map.of());
        request.setBackpackOnly(true);
        assertEquals(List.of(DRIF_SIZE.values()), sizes(request, candidates, "X", 12));
        request.setBackpackOnly(false);
        request.setMode(
                pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationMode.REORGANIZE);
        assertEquals(List.of(DRIF_SIZE.values()), sizes(request, candidates, "X", 12));
    }

    @Test
    void negativeResourceReductionUsesDirectedValueAndNonDominantLargerSizeIsNotPruned() {
        var type = DRIF_BONUS_TYPE.MANA_USAGE_REDUCTION;
        var request = OptimizationEngineFixture.request(type);
        var candidates = sizeCandidates(type, true);
        assertEquals(List.of(DRIF_SIZE.ARCYDRIF), sizes(request, candidates, "X", 6));
        candidates.get(1L).setBaseValue("-100%");
        assertTrue(sizes(request, candidates, "X", 6).contains(DRIF_SIZE.SUBDRIF));
    }

    private Map<Long, DrifTemplate> sizeCandidates(DRIF_BONUS_TYPE type, boolean negative) {
        Map<Long, DrifTemplate> candidates = new LinkedHashMap<>();
        for (DRIF_SIZE size : DRIF_SIZE.values()) {
            long id = size.ordinal() + 1L;
            var drif = OptimizationEngineFixture.drif(id, type);
            drif.setSize(size);
            drif.setBaseValue((negative ? "-" : "") + id + "%");
            drif.setIncrement(negative ? "-1%" : "1%");
            candidates.put(id, drif);
        }
        return candidates;
    }

    private List<DRIF_SIZE> sizes(
            pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationRequest request,
            Map<Long, DrifTemplate> candidates,
            String tier,
            int capacity) {
        var factory =
                new OptimizationSlotContextFactory(
                        new EquipmentPlacementRules(new EquipmentRulesRegistry()),
                        new UpgradeLevelPolicy(),
                        new ItemStatProcessor());
        var item =
                ItemTemplate.builder()
                        .id(1L)
                        .category(ITEM_CATEGORY.HELMET)
                        .rarity(RARITY.RARE)
                        .tier(tier)
                        .capacity(capacity)
                        .stats(Map.of())
                        .build();
        var slot = new EquipmentRequest.SlotData();
        slot.setItemId(1L);
        request.setOriginalSlots(Map.of("helmet", slot));
        return factory
                .createAll(request, Map.of(1L, item), candidates)
                .getFirst()
                .candidates()
                .stream()
                .map(DrifTemplate::getSize)
                .toList();
    }
}
