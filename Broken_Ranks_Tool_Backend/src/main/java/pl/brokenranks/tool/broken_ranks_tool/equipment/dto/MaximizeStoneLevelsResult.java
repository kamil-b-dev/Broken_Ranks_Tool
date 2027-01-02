package pl.brokenranks.tool.broken_ranks_tool.equipment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.Map;

/** Level patches and structured warnings; the client supplies display names. */
public record MaximizeStoneLevelsResult(Map<String, SlotUpdate> updates, List<Warning> warnings) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SlotUpdate(Map<String, Integer> drifLevels, List<Integer> orbLevels) {}

    public record Warning(String slot, boolean insufficientCapacity, List<LimitedDrif> limited) {}

    public record LimitedDrif(int index, int level, int maximum) {}
}
