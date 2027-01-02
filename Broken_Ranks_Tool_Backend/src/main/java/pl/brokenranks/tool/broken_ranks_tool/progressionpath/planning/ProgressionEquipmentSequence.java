package pl.brokenranks.tool.broken_ranks_tool.progressionpath.planning;

import java.util.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules.EquipmentRulesRegistry;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.entity.templates.*;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.input.EquipmentDataProvider.CalculationContext;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.dto.ProgressionTargetRequest;
import pl.brokenranks.tool.broken_ranks_tool.progressionpath.model.ProgressionStage;

/** Builds a small set of catalog milestones, with a separate epic-to-legendary weapon route. */
public final class ProgressionEquipmentSequence {
    private final CalculationContext context;
    private final EquipmentPlacementRules placement;

    public ProgressionEquipmentSequence(
            CalculationContext context, EquipmentPlacementRules placement) {
        this.context = context;
        this.placement = placement;
    }

    public List<ProgressionStage> generate(ProgressionTargetRequest input) {
        var target =
                new ProgressionStage("target", input.targetLevel(), input.targetEquipment())
                        .equipment();
        int firstLevel = input.startingPoint() == null ? 1 : input.startingPoint().characterLevel();
        if (firstLevel > input.targetLevel())
            throw new IllegalArgumentException(
                    "Poziom początkowy nie może przekraczać poziomu celu.");

        var routes = planRoutes(input, target, firstLevel);
        var milestones = new TreeSet<Integer>();
        milestones.add(firstLevel);
        milestones.add(input.targetLevel());
        routes.values().forEach(route -> milestones.addAll(route.keySet()));

        var result = new ArrayList<ProgressionStage>();
        if (input.startingPoint() != null)
            result.add(
                    new ProgressionStage(
                            "starting-point", firstLevel, input.startingPoint().equipment()));
        EquipmentRequest previous = null;
        for (int level : milestones) {
            if (level < firstLevel || level > input.targetLevel()) continue;
            var equipment = equipmentAtLevel(input, target, routes, firstLevel, level);
            previous = appendStage(result, previous, equipment, level);
        }
        // Never project away a supplied target stone, level, star or character statistic.
        add(result, input.targetLevel(), target);
        return List.copyOf(result);
    }

    private Map<String, NavigableMap<Integer, ItemTemplate>> planRoutes(
            ProgressionTargetRequest input, EquipmentRequest target, int firstLevel) {
        var routes = new TreeMap<String, NavigableMap<Integer, ItemTemplate>>();
        for (var entry : target.getSlots().entrySet()) {
            if (entry.getValue().getItemId() == null) continue;
            var goal = context.items().get(entry.getValue().getItemId());
            if (goal == null) throw new IllegalArgumentException("Nieznany przedmiot docelowy.");
            int goalLevel = plannedLevel(entry.getKey(), goal);
            if (goalLevel > input.targetLevel())
                throw new IllegalArgumentException(
                        "Ścieżka z przedmiotem "
                                + goal.getName()
                                + " wymaga poziomu celu co najmniej "
                                + goalLevel
                                + ".");
            var route =
                    route(entry.getKey(), goal, input.characterClass(), input.minItemLevelGap());
            var seen = new HashSet<Integer>();
            for (var required : input.requiredItems()) {
                if (!required.slot().equals(entry.getKey())) continue;
                var pinned = context.items().get(required.itemId());
                if (pinned == null
                        || !placement.isValidItem(pinned, required.slot())
                        || !available(pinned, input.characterClass())
                        || required.characterLevel() < plannedLevel(required.slot(), pinned)
                        || required.characterLevel() < firstLevel
                        || required.characterLevel() > input.targetLevel()
                        || !seen.add(required.characterLevel())
                        || required.characterLevel() == input.targetLevel()
                                && !pinned.getId().equals(goal.getId()))
                    throw new IllegalArgumentException(
                            "Niepoprawny obowiązkowy przedmiot pośredni.");
                if (required.slot().equals("weapon")
                        && goal.getRarity() == RARITY.LEGENDARY
                        && required.characterLevel() >= 120
                        && required.characterLevel() < 140
                        && !(pinned.getRarity() == RARITY.EPIC
                                && pinned.getName().equals(goal.getName())))
                    throw new IllegalArgumentException(
                            "Przed legendą wymagany jest epik profesji na 9★.");
                route.put(required.characterLevel(), pinned);
            }
            routes.put(entry.getKey(), route);
        }
        if (input.requiredItems().stream()
                .anyMatch(required -> !routes.containsKey(required.slot())))
            throw new IllegalArgumentException(
                    "Obowiązkowy przedmiot musi wskazywać slot obecny w celu i nieoznaczony res.");
        return routes;
    }

    private EquipmentRequest equipmentAtLevel(
            ProgressionTargetRequest input,
            EquipmentRequest target,
            Map<String, NavigableMap<Integer, ItemTemplate>> routes,
            int firstLevel,
            int level) {
        var equipment = new EquipmentRequest();
        equipment.setSlots(new LinkedHashMap<>());
        equipment.setCharacterStats(
                characterStats(target.getCharacterStats(), input.targetLevel(), level));
        for (var entry : target.getSlots().entrySet()) {
            String key = entry.getKey();
            equipment
                    .getSlots()
                    .put(
                            key,
                            stageSlot(
                                    input,
                                    key,
                                    entry.getValue(),
                                    routes.get(key),
                                    firstLevel,
                                    level));
        }
        return equipment;
    }

    private EquipmentRequest.SlotData stageSlot(
            ProgressionTargetRequest input,
            String key,
            EquipmentRequest.SlotData target,
            NavigableMap<Integer, ItemTemplate> route,
            int firstLevel,
            int level) {
        var result = emptySlot();
        if (input.resSlots() != null && input.resSlots().contains(key)) return result;

        var owned =
                input.startingPoint() == null
                        ? null
                        : input.startingPoint().equipment().getSlots().get(key);
        var selected = selectItem(input, key, target, route, owned, firstLevel, level);
        if (selected == null) {
            if (owned != null && owned.getSynergetic() != null)
                result.setSynergetic(owned.getSynergetic());
            return result;
        }

        var item = selected.getValue();
        boolean finalItem = Objects.equals(item.getId(), target.getItemId());
        result.setItemId(item.getId());
        boolean endgame = isEndgameItem(key, item, input.characterClass());
        boolean epicWeapon = key.equals("weapon") && item.getRarity() == RARITY.EPIC;
        // The epic weapon is acquired at nine stars. Other intermediate items use one star.
        int plannedStars =
                epicWeapon
                        ? (finalItem ? stars(target) : 9)
                        : (finalItem && endgame ? stars(target) : 1);
        result.setItemStars(plannedStars);
        if (owned != null && Objects.equals(item.getId(), owned.getItemId()))
            result.setItemStars(Math.max(stars(result), stars(owned)));

        builtIns(item, result);
        if (finalItem && (item.getRarity() == RARITY.EPIC || item.getRarity() == RARITY.SET)) {
            result.setDrifIds(
                    target.getDrifIds() == null
                            ? new ArrayList<>()
                            : new ArrayList<>(target.getDrifIds()));
            result.setDrifLevels(
                    target.getDrifLevels() == null
                            ? new LinkedHashMap<>()
                            : new LinkedHashMap<>(target.getDrifLevels()));
        }
        return result;
    }

    private Map.Entry<Integer, ItemTemplate> selectItem(
            ProgressionTargetRequest input,
            String key,
            EquipmentRequest.SlotData target,
            NavigableMap<Integer, ItemTemplate> route,
            EquipmentRequest.SlotData owned,
            int firstLevel,
            int level) {
        var selected = route == null ? null : route.floorEntry(level);
        var ownedItem = owned == null ? null : context.items().get(owned.getItemId());
        if (ownedItem == null) return selected;

        boolean ownedIsNewer =
                selected == null
                        || selected.getValue().getReqLevel() < ownedItem.getReqLevel()
                                && !Objects.equals(selected.getValue().getId(), target.getItemId());
        boolean requiredItemSelected =
                selected != null
                        && input.requiredItems().stream()
                                .anyMatch(
                                        required ->
                                                required.slot().equals(key)
                                                        && required.characterLevel() <= level
                                                        && required.itemId()
                                                                .equals(
                                                                        selected.getValue()
                                                                                .getId()));
        return ownedIsNewer && !requiredItemSelected ? Map.entry(firstLevel, ownedItem) : selected;
    }

    private boolean isEndgameItem(String key, ItemTemplate item, CHARACTER_CLASS characterClass) {
        return context.items().values().stream()
                .noneMatch(
                        other ->
                                available(other, characterClass)
                                        && placement.isValidItem(other, key)
                                        && matchesProfile(other, item, characterClass)
                                        && other.getReqLevel() > item.getReqLevel()
                                        && dominates(other, item));
    }

    private EquipmentRequest appendStage(
            List<ProgressionStage> result,
            EquipmentRequest previous,
            EquipmentRequest equipment,
            int level) {
        var oldWeapon = previous == null ? null : previous.getSlots().get("weapon");
        var newWeapon = equipment.getSlots().get("weapon");
        if (isLegendUpgrade(oldWeapon, newWeapon)) {
            // The epic already has nine stars from acquisition; the legend resets to one.
            int desiredStars = stars(newWeapon);
            newWeapon.setItemStars(1);
            add(result, level, equipment);
            equipment = copy(equipment, level);
            equipment.getSlots().get("weapon").setItemStars(desiredStars);
            if (desiredStars != 1) add(result, level, equipment);
        } else {
            add(result, level, equipment);
        }
        return equipment;
    }

    private NavigableMap<Integer, ItemTemplate> route(
            String key, ItemTemplate goal, CHARACTER_CLASS cls, int minItemLevelGap) {
        var route = new TreeMap<Integer, ItemTemplate>();
        ItemTemplate epic = null;
        if (key.equals("weapon") && goal.getRarity() == RARITY.LEGENDARY) {
            epic =
                    context.items().values().stream()
                            .filter(item -> item.getRarity() == RARITY.EPIC && available(item, cls))
                            .filter(item -> item.getName().equals(goal.getName()))
                            .filter(item -> plannedLevel(key, item) < plannedLevel(key, goal))
                            .min(Comparator.comparing(ItemTemplate::getId))
                            .orElseThrow(
                                    () ->
                                            new IllegalArgumentException(
                                                    "Brak epika poprzedzającego legendę "
                                                            + goal.getName()
                                                            + "."));
        }
        int cutoff = plannedLevel(key, epic == null ? goal : epic);
        var candidates =
                context.items().values().stream()
                        .filter(item -> available(item, cls) && placement.isValidItem(item, key))
                        .filter(item -> item.getRarity() == RARITY.RARE)
                        .filter(item -> item.getReqLevel() >= 1 && item.getReqLevel() < cutoff - 3)
                        .filter(item -> matchesProfile(item, goal, cls))
                        .sorted(
                                Comparator.comparingInt(ItemTemplate::getReqLevel)
                                        .thenComparing(ItemTemplate::getId))
                        .toList();
        // Near-level alternatives are compared together instead of suggesting two purchases
        // one or two levels apart. This three-level window is a planner heuristic, not a game rule.
        for (int index = 0; index < candidates.size(); ) {
            int start = candidates.get(index).getReqLevel();
            var group = new ArrayList<ItemTemplate>();
            while (index < candidates.size() && candidates.get(index).getReqLevel() <= start + 3)
                group.add(candidates.get(index++));
            var selected =
                    group.stream()
                            .max(
                                    Comparator.comparingInt(
                                                    (ItemTemplate item) ->
                                                            item.getProfile() == goal.getProfile()
                                                                    ? 1
                                                                    : 0)
                                            .thenComparingDouble(item -> affinity(item, goal))
                                            .thenComparing(
                                                    Comparator.comparingInt(
                                                                    ItemTemplate::getReqLevel)
                                                            .reversed())
                                            .thenComparing(
                                                    Comparator.comparing(ItemTemplate::getId)
                                                            .reversed()))
                            .orElseThrow();
            route.put(selected.getReqLevel(), selected);
        }
        if (epic != null) route.put(plannedLevel(key, epic), epic);
        route.put(plannedLevel(key, goal), goal);
        if (minItemLevelGap > 0) skipShortStages(route, goal, minItemLevelGap);
        return route;
    }

    private void skipShortStages(
            NavigableMap<Integer, ItemTemplate> route, ItemTemplate goal, int minimumGap) {
        Integer nextLevel = null;
        var iterator = route.descendingMap().entrySet().iterator();
        while (iterator.hasNext()) {
            var entry = iterator.next();
            boolean required =
                    entry.getValue().getId().equals(goal.getId())
                            || entry.getValue().getRarity() == RARITY.EPIC;
            if (!required && nextLevel != null && nextLevel - entry.getKey() < minimumGap)
                iterator.remove();
            else nextLevel = entry.getKey();
        }
    }

    // Acquisition milestones belong to the progression plan, not catalog wear requirements.
    private int plannedLevel(String key, ItemTemplate item) {
        int acquisitionLevel =
                key.equals("weapon")
                        ? switch (item.getRarity()) {
                            case EPIC -> 120;
                            case LEGENDARY -> 140;
                            default -> 1;
                        }
                        : 1;
        return Math.max(acquisitionLevel, item.getReqLevel());
    }

    public boolean isLegendUpgrade(
            EquipmentRequest.SlotData before, EquipmentRequest.SlotData after) {
        if (before == null
                || after == null
                || before.getItemId() == null
                || after.getItemId() == null) return false;
        var a = context.items().get(before.getItemId());
        var b = context.items().get(after.getItemId());
        return a.getRarity() == RARITY.EPIC
                && b.getRarity() == RARITY.LEGENDARY
                && a.getName().equals(b.getName());
    }

    private boolean available(ItemTemplate item, CHARACTER_CLASS cls) {
        return item.getClassScope() == ITEM_CLASS_SCOPE.UNIVERSAL
                || item.getClassScope() == ITEM_CLASS_SCOPE.RESTRICTED
                        && item.getAllowedClasses() != null
                        && item.getAllowedClasses().contains(cls);
    }

    private boolean matchesProfile(ItemTemplate item, ItemTemplate goal, CHARACTER_CLASS cls) {
        if (item.getCategory().name().startsWith("WEAPON"))
            return item.getCategory() == goal.getCategory();
        var profile = goal.getProfile();
        if (profile != ITEM_PROFILE.MAGICAL && profile != ITEM_PROFILE.PHYSICAL)
            profile =
                    Set.of(CHARACTER_CLASS.FIRE_MAGE, CHARACTER_CLASS.DRUID, CHARACTER_CLASS.VOODOO)
                                    .contains(cls)
                            ? ITEM_PROFILE.MAGICAL
                            : ITEM_PROFILE.PHYSICAL;
        return item.getProfile() == profile || item.getProfile() == ITEM_PROFILE.UNIVERSAL;
    }

    private double affinity(ItemTemplate item, ItemTemplate goal) {
        if (goal.getStats() == null || item.getStats() == null) return 0;
        return goal.getStats().entrySet().stream()
                .filter(entry -> entry.getValue() > 0)
                .mapToDouble(
                        entry ->
                                Math.min(
                                        1,
                                        Math.max(
                                                        0,
                                                        item.getStats()
                                                                .getOrDefault(entry.getKey(), 0.0))
                                                / entry.getValue()))
                .sum();
    }

    private boolean dominates(ItemTemplate candidate, ItemTemplate item) {
        if (candidate.getStats() == null || item.getStats() == null) return false;
        boolean noLoss =
                item.getStats().entrySet().stream()
                        .filter(entry -> entry.getValue() > 0)
                        .allMatch(
                                entry ->
                                        candidate.getStats().getOrDefault(entry.getKey(), 0.0)
                                                >= entry.getValue());
        return noLoss
                && candidate.getStats().entrySet().stream()
                        .anyMatch(
                                entry ->
                                        entry.getValue()
                                                > item.getStats()
                                                        .getOrDefault(entry.getKey(), 0.0));
    }

    private void builtIns(ItemTemplate item, EquipmentRequest.SlotData slot) {
        if (item.getRarity() != RARITY.EPIC && item.getRarity() != RARITY.SET) return;
        for (String name :
                EquipmentRulesRegistry.EPIC_BUILTIN_DRIFS.getOrDefault(item.getName(), List.of())) {
            var template =
                    context.drifs().values().stream()
                            .filter(
                                    drif ->
                                            drif.getBonusType().name().equals(name)
                                                    && drif.getSize() == DRIF_SIZE.MAGNIDRIF)
                            .min(Comparator.comparing(DrifTemplate::getId))
                            .orElseThrow(
                                    () ->
                                            new IllegalArgumentException(
                                                    "Brak szablonu wbudowanego drifa "
                                                            + name
                                                            + "."));
            slot.getDrifLevels().put("" + slot.getDrifIds().size(), 16);
            slot.getDrifIds().add(template.getId());
        }
    }

    public static EquipmentRequest.SlotData emptySlot() {
        var slot = new EquipmentRequest.SlotData();
        slot.setOrbIds(new ArrayList<>());
        slot.setOrbLevels(new ArrayList<>());
        slot.setDrifIds(new ArrayList<>());
        slot.setDrifLevels(new LinkedHashMap<>());
        return slot;
    }

    private EquipmentRequest copy(EquipmentRequest equipment, int level) {
        return new ProgressionStage("copy", level, equipment).equipment();
    }

    private void add(List<ProgressionStage> stages, int level, EquipmentRequest equipment) {
        if (!stages.isEmpty()
                && stages.getLast().characterLevel() == level
                && stages.getLast().equipment().equals(equipment)) return;
        stages.add(new ProgressionStage("stage-" + stages.size(), level, equipment));
    }

    public static int stars(EquipmentRequest.SlotData slot) {
        return slot.getItemStars() == null ? 1 : slot.getItemStars();
    }

    /** Floors each target allocation proportionally; unspent points are kept, never invented. */
    public static Map<String, Integer> characterStats(
            Map<String, Integer> target, int targetLevel, int level) {
        if (target == null) return Map.of();
        if (level == targetLevel) return new LinkedHashMap<>(target);
        var result = new LinkedHashMap<String, Integer>();
        for (var entry : target.entrySet()) {
            boolean resource = Set.of("PŻ", "Mana", "Kondycja").contains(entry.getKey());
            if (!resource
                    && !Set.of("Siła", "Zręczność", "Moc", "Wiedza", "Inteligencja")
                            .contains(entry.getKey())) continue;
            int base = resource ? 200 : 10;
            int ratio = resource ? 10 : 1;
            int points = Math.max(0, (entry.getValue() - base) / ratio);
            int projected = targetLevel <= 1 ? 0 : points * (level - 1) / (targetLevel - 1);
            result.put(entry.getKey(), Math.min(entry.getValue(), base + projected * ratio));
        }
        return result;
    }
}
