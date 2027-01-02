package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.validation;

import java.util.List;
import java.util.Map;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationRequest;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.SlotContext;

/** Checks that every requested lock refers to an equipped slot or occupied socket. */
final class OptimizationLockInputValidator {
    private OptimizationLockInputValidator() {}

    static String validate(OptimizationRequest request, Map<String, SlotContext> validSlots) {
        if (request.getLockedSlots() != null) {
            if (request.getLockedSlots().stream().anyMatch(java.util.Objects::isNull)) {
                return "Blokada slotu ma pustą nazwę.";
            }
            for (String key : request.getLockedSlots().stream().sorted().toList()) {
                if (!validSlots.containsKey(key)) {
                    return "Blokada slotu " + key + " nie wskazuje wyposażonego, poprawnego slotu.";
                }
            }
        }
        if (request.getLockedDrifs() != null) {
            if (request.getLockedDrifs().keySet().stream().anyMatch(java.util.Objects::isNull)) {
                return "Blokada drifa ma pustą nazwę slotu.";
            }
            for (String key : request.getLockedDrifs().keySet().stream().sorted().toList()) {
                if (!validSlots.containsKey(key)) {
                    return "Blokada drifa w slocie "
                            + key
                            + " nie wskazuje wyposażonego, poprawnego slotu.";
                }
                if (request.getLockedDrifs().get(key) == null) {
                    return "Blokada drifa w slocie " + key + " ma pustą listę indeksów.";
                }
                SlotContext slot = validSlots.get(key);
                List<Long> ids =
                        slot.original().getDrifIds() != null
                                ? slot.original().getDrifIds()
                                : List.of();
                for (Integer index : request.getLockedDrifs().get(key)) {
                    if (index == null)
                        return "Slot " + key + ": blokada drifa zawiera nieprawidłowy indeks.";
                    if (index < 0 || index >= ids.size() || ids.get(index) == null) {
                        return "Slot "
                                + key
                                + ": blokada drifa wskazuje pustą lub nieistniejącą pozycję.";
                    }
                    if (!slot.special() && index >= slot.maxDrifs()) {
                        return "Slot "
                                + key
                                + ": blokada drifa przekracza liczbę dostępnych gniazd.";
                    }
                }
            }
        }
        return null;
    }
}
