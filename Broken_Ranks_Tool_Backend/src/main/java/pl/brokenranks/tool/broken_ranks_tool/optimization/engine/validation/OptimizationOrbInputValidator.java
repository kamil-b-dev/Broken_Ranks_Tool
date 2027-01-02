package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.validation;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.ORB_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.RARITY;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.ItemTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.OrbTemplate;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;

/** Validates orb placement and uniqueness across the submitted equipment. */
final class OptimizationOrbInputValidator {
    private OptimizationOrbInputValidator() {}

    static String validate(
            EquipmentPlacementRules placementRules,
            String key,
            EquipmentRequest.SlotData data,
            ItemTemplate item,
            Map<Long, OrbTemplate> orbs,
            Set<ORB_BONUS_TYPE> usedBonuses) {
        List<Long> ids = data.getOrbIds() != null ? data.getOrbIds() : List.of();
        int limit = item.getRarity() == RARITY.LEGENDARY ? 2 : 1;
        if (ids.size() > limit) return "Slot " + key + ": przekroczono liczbę orbów.";
        boolean gap = false;
        Set<ORB_BONUS_TYPE> local = new HashSet<>();
        for (int index = 0; index < ids.size(); index++) {
            Long id = ids.get(index);
            if (id == null) {
                if (data.getOrbLevels() != null && index < data.getOrbLevels().size()) {
                    return "Slot " + key + ": podano poziom dla nieistniejącego orba.";
                }
                gap = true;
                continue;
            }
            if (gap) return "Slot " + key + ": orby nie mogą zawierać pustej pozycji.";
            OrbTemplate orb = orbs.get(id);
            if (orb == null || orb.getBonusType() == null || orb.getSize() == null) {
                return "Slot " + key + ": nie znaleziono poprawnego orba o ID " + id + ".";
            }
            if (!placementRules.isValidOrb(orb, key, item, index > 0)) {
                return "Slot " + key + ": orb nie pasuje do tego slotu lub pozycji.";
            }
            if (!placementRules.isValidOrbSizeForTier(orb, item)) {
                return "Slot " + key + ": rozmiar orba przekracza tier przedmiotu.";
            }
            Integer level =
                    data.getOrbLevels() != null && index < data.getOrbLevels().size()
                            ? data.getOrbLevels().get(index)
                            : Integer.valueOf(1);
            if (level == null || level < 1 || level > orb.getSize().getMaxLevel()) {
                return "Slot " + key + ": poziom orba jest poza dozwolonym zakresem.";
            }
            if (!local.add(orb.getBonusType())) {
                return "Slot " + key + ": orby powtarzają ten sam typ bonusu.";
            }
            if (!usedBonuses.add(orb.getBonusType())) {
                return "Bonus orba " + orb.getBonusType().name() + " powtarza się w zestawie.";
            }
        }
        if (data.getOrbLevels() != null && data.getOrbLevels().size() > ids.size()) {
            return "Slot " + key + ": podano poziom dla nieistniejącego orba.";
        }
        return null;
    }
}
