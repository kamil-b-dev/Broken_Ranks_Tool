package pl.brokenranks.tool.broken_ranks_tool.equipment.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest.SlotData;

/** Requests maximum upgrade levels for the stones already placed in equipment. */
public record MaximizeStoneLevelsRequest(
        @NotNull Kind kind, @NotNull @Size(max = 12) Map<String, @NotNull @Valid SlotData> slots) {
    public enum Kind {
        DRIFS,
        ORBS
    }
}
