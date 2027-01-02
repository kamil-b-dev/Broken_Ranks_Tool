package pl.brokenranks.tool.broken_ranks_tool.equipment.service.levels;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest.SlotData;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsRequest.Kind;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult.LimitedDrif;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult.Warning;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.persistence.repository.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.UpgradeLevelPolicy;

class MaximizeStoneLevelsServiceTests {
    private final ItemTemplateRepository items = mock(ItemTemplateRepository.class);
    private final DrifTemplateRepository drifs = mock(DrifTemplateRepository.class);
    private final OrbTemplateRepository orbs = mock(OrbTemplateRepository.class);
    private final MaximizeStoneLevelsService service =
            new MaximizeStoneLevelsService(
                    items, drifs, orbs, new UpgradeLevelPolicy(), new EquipmentRulesRegistry());
    private ItemTemplate item;
    private SlotData slot;

    @BeforeEach
    void setUp() {
        item = ItemTemplate.builder().id(9L).name("Hełm").capacity(6).rarity(RARITY.RARE).build();
        slot = new SlotData();
        slot.setItemId(9L);
        slot.setItemStars(1);
        slot.setDrifIds(List.of(1L, 2L, 3L));
        when(items.findAllById(anyCollection())).thenReturn(List.of(item));
        when(drifs.findAllById(anyCollection()))
                .thenReturn(
                        List.of(
                                drif(1, DRIF_SIZE.ARCYDRIF),
                                drif(2, DRIF_SIZE.ARCYDRIF),
                                drif(3, DRIF_SIZE.ARCYDRIF)));
    }

    private DrifTemplate drif(long id, DRIF_SIZE size) {
        return DrifTemplate.builder()
                .id(id)
                .size(size)
                .bonusType(DRIF_BONUS_TYPE.MANA_REGEN)
                .build();
    }

    private MaximizeStoneLevelsRequest request(Kind kind) {
        return new MaximizeStoneLevelsRequest(kind, Map.of("helmet", slot));
    }

    @Test
    void reservesMinimumPowerAndReportsLimitedDrifs() {
        var result = service.maximize(request(Kind.DRIFS));
        assertThat(result.updates().get("helmet").drifLevels())
                .containsExactlyInAnyOrderEntriesOf(Map.of("0", 21, "1", 6, "2", 6));
        assertThat(result.warnings())
                .containsExactly(
                        new Warning(
                                "helmet",
                                false,
                                List.of(new LimitedDrif(1, 6, 21), new LimitedDrif(2, 6, 21))));
        verifyNoInteractions(orbs);
    }

    @Test
    void usesStarsAndRespectsEachDrifSize() {
        slot.setItemStars(9);
        when(drifs.findAllById(anyCollection()))
                .thenReturn(
                        List.of(
                                drif(1, DRIF_SIZE.SUBDRIF),
                                drif(2, DRIF_SIZE.ARCYDRIF),
                                drif(3, DRIF_SIZE.ARCYDRIF)));
        var result = service.maximize(request(Kind.DRIFS));
        assertThat(result.updates().get("helmet").drifLevels())
                .containsExactlyInAnyOrderEntriesOf(Map.of("0", 6, "1", 21, "2", 21));
        assertThat(result.warnings()).isEmpty();
    }

    @Test
    void builtInDrifsDoNotConsumeCapacity() {
        item.setRarity(RARITY.EPIC);
        item.setCapacity(0);
        var result = service.maximize(request(Kind.DRIFS));
        assertThat(result.updates().get("helmet").drifLevels())
                .containsExactlyInAnyOrderEntriesOf(Map.of("0", 16, "1", 16, "2", 16));
        assertThat(result.warnings()).isEmpty();
    }

    @Test
    void impossibleMinimumDoesNotProduceAnUpdate() {
        item.setCapacity(2);
        var result = service.maximize(request(Kind.DRIFS));
        assertThat(result.updates()).isEmpty();
        assertThat(result.warnings()).containsExactly(new Warning("helmet", true, List.of()));
    }

    @Test
    void maximizesOrbsAndPreservesEmptyPositions() {
        slot.setOrbIds(Arrays.asList(4L, null, 5L));
        when(orbs.findAllById(anyCollection()))
                .thenReturn(
                        List.of(
                                OrbTemplate.builder().id(4L).size(ORB_SIZE.SUBORB).build(),
                                OrbTemplate.builder().id(5L).size(ORB_SIZE.ARCYORB).build()));
        var result = service.maximize(request(Kind.ORBS));
        assertThat(result.updates().get("helmet").orbLevels()).containsExactly(1, null, 3);
        assertThat(result.warnings()).isEmpty();
        verifyNoInteractions(drifs);
    }

    @Test
    void skipsMissingTemplatesAndEmptySlots() {
        slot.setItemId(null);
        assertThat(service.maximize(request(Kind.DRIFS)).updates()).isEmpty();
        verifyNoInteractions(items, drifs, orbs);
        slot.setItemId(99L);
        assertThat(service.maximize(request(Kind.DRIFS)).updates()).isEmpty();
    }

    @Test
    void rejectsUnknownSlotsAndMissingRequests() {
        assertThatThrownBy(
                        () ->
                                service.maximize(
                                        new MaximizeStoneLevelsRequest(
                                                Kind.DRIFS, Map.of("not-a-slot", slot))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.maximize(null))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(items, drifs, orbs);
    }
}
