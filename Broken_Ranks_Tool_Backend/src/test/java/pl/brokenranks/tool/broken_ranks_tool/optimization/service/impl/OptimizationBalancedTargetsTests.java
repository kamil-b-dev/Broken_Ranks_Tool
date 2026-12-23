package pl.brokenranks.tool.broken_ranks_tool.optimization.service.impl;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_SIZE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.persistence.repository.DrifTemplateRepository;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.EquipmentStatsCalculatorService;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationRequest;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "spring.jpa.show-sql=false")
class OptimizationBalancedTargetsTests {
    @Autowired private CustomModsOptimizationServiceImpl optimizer;
    @Autowired private ObjectMapper mapper;
    @Autowired private EquipmentStatsCalculatorService calculator;
    @Autowired private DrifTemplateRepository drifs;

    @Test
    void searchesBalancedEndgameWithSelectedMaximization() throws Exception {
        var request = request();
        var result = optimizer.optimize(request);
        assertNotNull(result.getCalculationResult());
        assertTrue(result.getSummary().isSuccess(), result.getSummary().getMessage());
        assertEquals(
                calculator.calculateWithSources(result.getOptimizedSetup()),
                result.getCalculationResult());
        // A manually feasible configuration reached 99.25%; no particular slot or
        // placement signature is prescribed, only the previously achievable objective.
        double damage =
                Double.parseDouble(
                        result.getCalculationResult().stats().get("DAMAGE_MAGIC").replace("%", ""));
        assertTrue(damage >= 99.25 - 0.01, "Magic damage: " + damage);
        assertTrue(
                result.getSummary().getGoalResults().stream()
                        .allMatch(goal -> !Boolean.FALSE.equals(goal.targetSatisfied())));
        var ids =
                result.getOptimizedSetup().getSlots().values().stream()
                        .flatMap(slot -> slot.getDrifIds().stream())
                        .filter(Objects::nonNull)
                        .distinct()
                        .toList();
        assertTrue(
                drifs.findAllById(ids).stream()
                        .allMatch(drif -> drif.getSize() == DRIF_SIZE.ARCYDRIF));
        System.out.printf(
                java.util.Locale.ROOT,
                "BALANCED_BENCHMARK damage=%.2f seconds=%.3f%n",
                damage,
                result.getSummary().getExecutionTimeSeconds());
    }

    @Test
    void coordinatedSearchPreservesLockedStoneAndExplicitSizeQuantity() throws Exception {
        var request = request();
        var weapon = request.getOriginalSlots().get("weapon");
        weapon.setDrifIds(List.of(104L));
        weapon.setDrifLevels(Map.of("0", 21));
        request.setLockedDrifs(Map.of("weapon", Set.of(0)));
        request.setDrifSizeQuantities(
                Map.of(
                        DRIF_BONUS_TYPE.DOUBLE_HIT_ROLL_CHANCE,
                        Map.of(DRIF_SIZE.SUBDRIF, new OptimizationRequest.QuantityRange(1, 1))));
        var result = optimizer.optimize(request);
        assertNotNull(result.getCalculationResult(), result.getSummary().getMessage());
        var setup = result.getOptimizedSetup();
        assertEquals(104L, setup.getSlots().get("weapon").getDrifIds().getFirst());
        assertEquals(21, setup.getSlots().get("weapon").getDrifLevels().get("0"));
        long smallDur =
                setup.getSlots().values().stream()
                        .flatMap(slot -> slot.getDrifIds().stream())
                        .filter(id -> Long.valueOf(101L).equals(id))
                        .count();
        assertEquals(1L, smallDur);
        assertEquals(calculator.calculateWithSources(setup), result.getCalculationResult());
    }

    private OptimizationRequest request() throws Exception {
        try (var input =
                Objects.requireNonNull(
                        getClass()
                                .getResourceAsStream(
                                        "/optimization/fire-mage-balanced-targets.json"))) {
            return mapper.readValue(input, OptimizationRequest.class);
        }
    }
}
