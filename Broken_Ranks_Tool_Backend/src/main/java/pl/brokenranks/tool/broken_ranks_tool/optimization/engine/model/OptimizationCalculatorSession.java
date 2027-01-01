package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model;

import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Supplier;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.EquipmentRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.NumericStats;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.calculator.input.EquipmentDataProvider.CalculationContext;
import pl.brokenranks.tool.broken_ranks_tool.optimization.cache.BoundedSearchCache;

/** Lazily prepares calculator templates for one search, shared with its focused variants. */
public final class OptimizationCalculatorSession {
    private CalculationContext catalog;
    private Function<EquipmentRequest, NumericStats> numericCalculation;
    private boolean numericPrepared;
    private final Map<String, NumericStats> numericCache =
            new BoundedSearchCache<>(BoundedSearchCache.MAX_CALCULATIONS);

    public void catalog(CalculationContext catalog) {
        if (this.catalog != null) throw new IllegalStateException("Catalog already prepared");
        this.catalog = catalog;
    }

    public CalculationContext catalog() {
        return catalog;
    }

    public Map<String, NumericStats> numericCache() {
        return numericCache;
    }

    public NumericStats calculateNumeric(
            EquipmentRequest setup,
            Supplier<Function<EquipmentRequest, NumericStats>> preparation,
            Supplier<Map<String, String>> fallback) {
        if (!numericPrepared) {
            numericCalculation = preparation.get();
            numericPrepared = true;
        }
        return numericCalculation == null
                ? NumericStats.fromFormatted(fallback.get())
                : numericCalculation.apply(setup);
    }

    // Per-run cache of reusable value-cache keys: no short-lived record per evaluated placement.
    private final Map<Long, DrifLevelKey[]> drifLevelKeys = new HashMap<>();

    public DrifLevelKey drifLevelKey(Long id, int level) {
        if (level < 0 || level > 21) return new DrifLevelKey(id, level);
        DrifLevelKey[] keys = drifLevelKeys.computeIfAbsent(id, ignored -> new DrifLevelKey[22]);
        if (keys[level] == null) keys[level] = new DrifLevelKey(id, level);
        return keys[level];
    }

    private final OptimizationSearchMetrics metrics = new OptimizationSearchMetrics();

    public OptimizationSearchMetrics metrics() {
        return metrics;
    }

    private Function<EquipmentRequest, Map<String, String>> calculation;

    public Map<String, String> calculate(
            EquipmentRequest setup,
            Supplier<Function<EquipmentRequest, Map<String, String>>> preparation,
            Function<EquipmentRequest, Map<String, String>> fallback) {
        if (calculation == null) {
            calculation = preparation.get();
            if (calculation == null) calculation = fallback;
        }
        return calculation.apply(setup);
    }
}
