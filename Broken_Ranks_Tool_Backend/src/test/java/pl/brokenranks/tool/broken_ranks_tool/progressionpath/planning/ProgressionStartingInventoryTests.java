package pl.brokenranks.tool.broken_ranks_tool.progressionpath.planning;

import static org.junit.jupiter.api.Assertions.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.input.EquipmentDataProvider.CalculationContext;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.dto.ProgressionTargetRequest.OwnedResource;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.dto.ProgressionTargetRequest.ResourceKind;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.dto.ProgressionTargetRequest.StartingPoint;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.model.ProgressionDrif;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.service.ProgressionDrifReplayService;

class ProgressionStartingInventoryTests {
    private final ItemTemplate cape =
            ItemTemplate.builder()
                    .id(10L)
                    .category(ITEM_CATEGORY.CAPE)
                    .tier("X")
                    .rarity(RARITY.RARE)
                    .build();
    private final DrifTemplate drif =
            DrifTemplate.builder()
                    .id(20L)
                    .size(DRIF_SIZE.BIDRIF)
                    .bonusType(DRIF_BONUS_TYPE.CRITICAL_CHANCE)
                    .build();
    private final OrbTemplate orb =
            OrbTemplate.builder()
                    .id(30L)
                    .size(ORB_SIZE.BIORB)
                    .bonusType(ORB_BONUS_TYPE.STRONGER_CRIT_CHANCE)
                    .category(ORB_CATEGORY.OFFENSIVE)
                    .build();
    private final CalculationContext context =
            new CalculationContext(Map.of(10L, cape), Map.of(30L, orb), Map.of(20L, drif));
    private final EquipmentPlacementRules placement =
            new EquipmentPlacementRules(new EquipmentRulesRegistry());
    private final ProgressionTransition transition =
            new ProgressionTransition(context, new ProgressionDrifReplayService(placement));
    private final ProgressionOrbs orbs = new ProgressionOrbs(context, placement);

    private EquipmentRequest equipment(EquipmentRequest.SlotData slot) {
        var request = new EquipmentRequest();
        request.setSlots(slot == null ? Map.of() : Map.of("cape", slot));
        return request;
    }

    private EquipmentRequest.SlotData capeWithStones() {
        var slot = new EquipmentRequest.SlotData();
        slot.setItemId(10L);
        slot.setDrifIds(List.of(20L));
        slot.setDrifLevels(Map.of("0", 6));
        slot.setOrbIds(List.of(30L));
        slot.setOrbLevels(List.of(2));
        return slot;
    }

    private ProgressionStartingInventory inventory(List<OwnedResource> resources) {
        return new ProgressionStartingInventory(
                new StartingPoint(100, equipment(null), resources),
                context,
                ignored -> null,
                transition,
                orbs);
    }

    @Test
    void keepsSeparateOwnedOccurrencesAndStonesInsideBackpackItems() {
        var equipped = capeWithStones();
        var stored = capeWithStones();
        var calls = new AtomicInteger();
        var result =
                new ProgressionStartingInventory(
                        new StartingPoint(
                                100,
                                equipment(equipped),
                                List.of(
                                        new OwnedResource("drif", ResourceKind.DRIF, 20L, 11, null),
                                        new OwnedResource("orb", ResourceKind.ORB, 30L, 3, null),
                                        new OwnedResource(
                                                "cape", ResourceKind.ITEM, null, null, stored))),
                        context,
                        request -> {
                            calls.incrementAndGet();
                            assertEquals(stored, request.getSlots().get("cape"));
                            return null;
                        },
                        transition,
                        orbs);

        assertEquals(1, calls.get());
        assertEquals(
                List.of(
                        new ProgressionDrif(
                                "equipped:cape:0", 20, 6, new ProgressionDrif.Position("cape", 0)),
                        new ProgressionDrif("backpack:DRIF:drif", 20, 11, null),
                        new ProgressionDrif("backpack:ITEM:cape:drif:0", 20, 6, null)),
                result.drifs());
        assertEquals(
                List.of("orb:STRONGER_CRIT_CHANCE", "backpack:ORB:orb", "backpack:ITEM:cape:orb:0"),
                result.orbs().stream().map(ProgressionOrbs.Stone::instanceId).toList());
        assertNull(result.orbs().getLast().position());
        assertEquals(List.of(stored), result.items());
        assertThrows(UnsupportedOperationException.class, () -> result.drifs().clear());
    }

    @Test
    void rejectsDuplicateIdsEvenAcrossResourceKinds() {
        var error =
                assertThrows(
                        IllegalArgumentException.class,
                        () ->
                                inventory(
                                        List.of(
                                                new OwnedResource(
                                                        "same", ResourceKind.DRIF, 20L, 6, null),
                                                new OwnedResource(
                                                        "same", ResourceKind.ORB, 30L, 2, null))));
        assertTrue(error.getMessage().contains("Powtórzone ID"));
    }

    @Test
    void rejectsUnknownOrInvalidStoneOccurrences() {
        var invalid =
                List.of(
                        new OwnedResource("a", ResourceKind.DRIF, null, 1, null),
                        new OwnedResource("b", ResourceKind.DRIF, 999L, 1, null),
                        new OwnedResource("c", ResourceKind.DRIF, 20L, null, null),
                        new OwnedResource("d", ResourceKind.DRIF, 20L, 0, null),
                        new OwnedResource("e", ResourceKind.DRIF, 20L, 12, null),
                        new OwnedResource("f", ResourceKind.DRIF, 20L, 6, capeWithStones()),
                        new OwnedResource("g", ResourceKind.ORB, 999L, 1, null),
                        new OwnedResource("h", ResourceKind.ORB, 30L, null, null),
                        new OwnedResource("i", ResourceKind.ORB, 30L, 4, null),
                        new OwnedResource("j", ResourceKind.ORB, 30L, 2, capeWithStones()));
        for (var entry : invalid)
            assertThrows(
                    IllegalArgumentException.class, () -> inventory(List.of(entry)), entry.id());
    }

    @Test
    void rejectsMalformedItemsAndPropagatesItemValidationWithoutMutatingInput() {
        var unknown = capeWithStones();
        unknown.setItemId(999L);
        for (var entry :
                List.of(
                        new OwnedResource("a", ResourceKind.ITEM, null, null, null),
                        new OwnedResource("b", ResourceKind.ITEM, null, null, unknown),
                        new OwnedResource("c", ResourceKind.ITEM, 10L, null, capeWithStones()),
                        new OwnedResource("d", ResourceKind.ITEM, null, 1, capeWithStones())))
            assertThrows(
                    IllegalArgumentException.class, () -> inventory(List.of(entry)), entry.id());

        var stored = capeWithStones();
        var resources =
                new ArrayList<>(
                        List.of(new OwnedResource("cape", ResourceKind.ITEM, null, null, stored)));
        var error =
                assertThrows(
                        IllegalArgumentException.class,
                        () ->
                                new ProgressionStartingInventory(
                                        new StartingPoint(100, equipment(null), resources),
                                        context,
                                        ignored -> {
                                            throw new IllegalArgumentException("invalid equipment");
                                        },
                                        transition,
                                        orbs));
        assertEquals("invalid equipment", error.getMessage());
        assertEquals(List.of(20L), stored.getDrifIds());
        assertEquals(1, resources.size());
    }
}
