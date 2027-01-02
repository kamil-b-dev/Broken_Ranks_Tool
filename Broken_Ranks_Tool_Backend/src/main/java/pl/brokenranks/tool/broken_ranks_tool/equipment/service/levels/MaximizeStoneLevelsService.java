package pl.brokenranks.tool.broken_ranks_tool.equipment.service.levels;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_SIZE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.RARITY;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.DrifPowerRules;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest.SlotData;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult.LimitedDrif;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult.SlotUpdate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult.Warning;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.DrifTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.ItemTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.OrbTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.persistence.repository.DrifTemplateRepository;
import pl.brokenranks.tool.broken_ranks_tool.equipment.persistence.repository.ItemTemplateRepository;
import pl.brokenranks.tool.broken_ranks_tool.equipment.persistence.repository.OrbTemplateRepository;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.UpgradeLevelPolicy;

/** Maximizes existing stones in socket order, reserving minimum power for later drifs. */
@Service
@RequiredArgsConstructor
public class MaximizeStoneLevelsService {
    private final ItemTemplateRepository items;
    private final DrifTemplateRepository drifs;
    private final OrbTemplateRepository orbs;
    private final UpgradeLevelPolicy upgrades;
    private final EquipmentRulesRegistry rules;

    @Transactional(readOnly = true)
    public MaximizeStoneLevelsResult maximize(MaximizeStoneLevelsRequest request) {
        if (request == null
                || request.kind() == null
                || request.slots() == null
                || request.slots().size() > 12
                || request.slots().entrySet().stream()
                        .anyMatch(
                                entry ->
                                        !rules.getSlotItemRules().containsKey(entry.getKey())
                                                || entry.getValue() == null)) {
            throw new IllegalArgumentException("Konfiguracja zawiera nieprawidłowy slot.");
        }
        var slots = request.slots().values();
        Set<Long> itemIds =
                slots.stream()
                        .map(SlotData::getItemId)
                        .filter(Objects::nonNull)
                        .collect(Collectors.toCollection(LinkedHashSet::new));
        var itemMap =
                itemIds.isEmpty()
                        ? Map.<Long, ItemTemplate>of()
                        : index(items.findAllById(itemIds), ItemTemplate::getId);
        Set<Long> stoneIds = new LinkedHashSet<>();
        for (var slot : slots) {
            if (slot.getItemId() == null || !itemMap.containsKey(slot.getItemId())) continue;
            var ids =
                    request.kind() == MaximizeStoneLevelsRequest.Kind.DRIFS
                            ? slot.getDrifIds()
                            : slot.getOrbIds();
            if (ids != null) ids.stream().filter(Objects::nonNull).forEach(stoneIds::add);
        }
        var drifMap =
                request.kind() == MaximizeStoneLevelsRequest.Kind.DRIFS && !stoneIds.isEmpty()
                        ? index(drifs.findAllById(stoneIds), DrifTemplate::getId)
                        : Map.<Long, DrifTemplate>of();
        var orbMap =
                request.kind() == MaximizeStoneLevelsRequest.Kind.ORBS && !stoneIds.isEmpty()
                        ? index(orbs.findAllById(stoneIds), OrbTemplate::getId)
                        : Map.<Long, OrbTemplate>of();
        Map<String, SlotUpdate> updates = new LinkedHashMap<>();
        List<Warning> warnings = new ArrayList<>();
        request.slots()
                .forEach(
                        (key, slot) -> {
                            var item =
                                    slot.getItemId() == null ? null : itemMap.get(slot.getItemId());
                            if (item == null) return;
                            if (request.kind() == MaximizeStoneLevelsRequest.Kind.ORBS) {
                                List<Integer> levels = new ArrayList<>();
                                if (slot.getOrbIds() != null) {
                                    for (Long id : slot.getOrbIds()) {
                                        var orb = id == null ? null : orbMap.get(id);
                                        levels.add(
                                                orb == null
                                                        ? null
                                                        : upgrades.sanitizeOrbLevel(
                                                                Integer.MAX_VALUE, orb));
                                    }
                                }
                                updates.put(key, new SlotUpdate(null, levels));
                            } else {
                                maximizeDrifs(key, slot, item, drifMap, updates, warnings);
                            }
                        });
        return new MaximizeStoneLevelsResult(updates, warnings);
    }

    private void maximizeDrifs(
            String key,
            SlotData slot,
            ItemTemplate item,
            Map<Long, DrifTemplate> catalog,
            Map<String, SlotUpdate> updates,
            List<Warning> warnings) {
        boolean builtIn = item.getRarity() == RARITY.EPIC || item.getRarity() == RARITY.SET;
        var ids = slot.getDrifIds() == null ? List.<Long>of() : slot.getDrifIds();
        int remaining =
                upgrades.calculateItemCapacity(
                        item, slot.getItemStars() == null ? 1 : slot.getItemStars());
        if (!builtIn) {
            for (Long id : ids) if (id != null) remaining -= power(catalog.get(id));
        }
        Map<String, Integer> levels = new LinkedHashMap<>();
        List<LimitedDrif> limited = new ArrayList<>();
        for (int index = 0; index < ids.size(); index++) {
            Long id = ids.get(index);
            var drif = id == null ? null : catalog.get(id);
            if (drif == null) continue;
            int maximum =
                    builtIn
                            ? DRIF_SIZE.MAGNIDRIF.getMaxLevel()
                            : drif.getSize() == null
                                    ? DRIF_SIZE.ARCYDRIF.getMaxLevel()
                                    : drif.getSize().getMaxLevel();
            int level = maximum;
            if (!builtIn) {
                int power = power(drif);
                while (level > 1
                        && power * (DrifPowerRules.effectiveMultiplier(level) - 1) > remaining)
                    level--;
                remaining -= power * (DrifPowerRules.effectiveMultiplier(level) - 1);
            }
            levels.put(Integer.toString(index), level);
            if (level < maximum) limited.add(new LimitedDrif(index, level, maximum));
        }
        if (!builtIn && remaining < 0) {
            warnings.add(new Warning(key, true, List.of()));
            return;
        }
        updates.put(key, new SlotUpdate(levels, null));
        if (!limited.isEmpty()) warnings.add(new Warning(key, false, limited));
    }

    private int power(DrifTemplate drif) {
        return drif == null || drif.getBonusType() == null ? 0 : drif.getBonusType().getBasePower();
    }

    private <T> Map<Long, T> index(Collection<T> values, Function<T, Long> id) {
        return values.stream().collect(Collectors.toMap(id, Function.identity()));
    }
}
