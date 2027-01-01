package pl.brokenranks.tool.broken_ranks_tool.optimization.reorganization;

import java.util.*;
import org.springframework.stereotype.Component;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_BONUS_TYPE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.domain.enums.DRIF_SIZE;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.validator.EquipmentPlacementRules;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationResponse.BackpackDrifUsage;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationResponse.ReorganizationDrifUsage;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.OptimizationSummary.StatChange;
import pl.brokenranks.tool.broken_ranks_tool.optimization.dto.ReorganizationOptions.Upgrade;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation.OptimizationQualityComparator;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.evaluation.OptimizationStateEvaluator;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model.*;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.result.OptimizationResultAssembler;
import pl.brokenranks.tool.broken_ranks_tool.optimization.engine.search.pipeline.OptimizationSearchPipeline.PipelineResult;
import pl.brokenranks.tool.broken_ranks_tool.optimization.reorganization.OwnedDrifPool.*;

/** Bounded deterministic search over actual template/level multiplicities, without level allocation. */
@Component
public final class OwnedDrifSearch {
    private static final int BEAM_WIDTH = 48;
    private final EquipmentPlacementRules placementRules;
    private final OptimizationStateEvaluator evaluator;
    private final OptimizationResultAssembler assembler;
    private final OwnedDrifConstraints constraints;

    public OwnedDrifSearch(
            EquipmentPlacementRules placementRules,
            OptimizationStateEvaluator evaluator,
            OptimizationResultAssembler assembler) {
        this.placementRules = placementRules;
        this.evaluator = evaluator;
        this.assembler = assembler;
        this.constraints = new OwnedDrifConstraints(placementRules, evaluator, assembler);
    }

    public String blockingReason(OptimizationContext context) {
        return ReorganizationTaskPreflight.blockingReason(context, placementRules);
    }

    public String validateSupply(OptimizationContext context) {
        return constraints.validateSupply(context);
    }

    public PipelineResult optimize(OptimizationContext context) {
        var options = context.request().getReorganization();
        var upgrades = options == null ? List.<Upgrade>of() : options.requestedUpgrades();
        if (upgrades.size() != 1 || !upgrades.getFirst().isMaximizeLevel())
            return optimizeLevel(context);
        var upgrade = upgrades.getFirst();
        var slot = context.request().getOriginalSlots().get(upgrade.getSourceSlotKey());
        int initial =
                slot.getDrifLevels() == null
                        ? 1
                        : slot.getDrifLevels()
                                .getOrDefault(String.valueOf(upgrade.getSourceDrifIndex()), 1);
        int requested = upgrade.getTargetLevel();
        for (int level = requested; level >= initial; level--) {
            if (level != requested
                    && level != initial
                    && !DRIF_SIZE.meaningfulLevels().contains(level)) continue;
            upgrade.setTargetLevel(level);
            PipelineResult result = optimizeLevel(context);
            if (result != null) return result;
        }
        upgrade.setTargetLevel(requested);
        return null;
    }

    private PipelineResult optimizeLevel(OptimizationContext context) {
        long started = System.nanoTime();
        OwnedDrifPool pool = new OwnedDrifPool(context);
        assembler.calibrateCalculatorBaseline(pool.fixed, context);
        constraints.prepareProtections(pool, context);
        Map<Position, List<Stone>> choices = new LinkedHashMap<>();
        for (Position position : pool.positions) {
            choices.put(
                    position,
                    pool.supply.keySet().stream()
                            .filter(stone -> constraints.fits(stone, position.slot(), context))
                            .toList());
        }
        List<Position> ordered =
                pool.positions.stream()
                        .sorted(
                                Comparator.comparingInt(
                                                (Position position) -> choices.get(position).size())
                                        .thenComparing(position -> -position.slot().drifBonus())
                                        .thenComparing(position -> position.slot().key())
                                        .thenComparingInt(Position::index))
                        .toList();
        List<BuildState> candidates = new ArrayList<>();
        if (constraints.valid(pool.original, pool, context)) candidates.add(pool.original.copy());
        if (constraints.valid(pool.fixed, pool, context)) candidates.add(pool.fixed.copy());
        seedUnequipping(pool, context, candidates);
        seedSwaps(pool, context, candidates);
        long upperBound = 1;
        for (Position position : ordered) {
            upperBound *= choices.get(position).size() + 1L;
            if (upperBound > context.beamSearchBudget().remaining() / 2) break;
        }
        if (upperBound <= context.beamSearchBudget().remaining() / 2) {
            enumerate(pool.fixed.copy(), 0, ordered, choices, pool, context, candidates);
        } else {
            beam(ordered, choices, pool, context, candidates);
        }
        candidates.sort(stateComparator(pool, context));
        BuildState best = candidates.isEmpty() ? null : candidates.getFirst();
        if (best != null) best = refine(best, pool, context);
        if (best != null) candidates.add(best);
        // Verify finalists with the shared calculator and retain the baseline as a competitor.
        List<BuildState> finalists =
                candidates.stream()
                        .sorted(stateComparator(pool, context))
                        .filter(state -> constraints.valid(state, pool, context))
                        .collect(
                                java.util.stream.Collectors.toMap(
                                        BuildState::signature,
                                        state -> state,
                                        (left, right) -> left,
                                        LinkedHashMap::new))
                        .values()
                        .stream()
                        .limit(16)
                        .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        if (constraints.valid(pool.original, pool, context)
                && finalists.stream()
                        .noneMatch(s -> s.signature().equals(pool.original.signature())))
            finalists.add(pool.original);
        Quality bestQuality = null;
        best = null;
        OptimizationQualityComparator comparator = new OptimizationQualityComparator();
        for (BuildState state : finalists) {
            Quality quality =
                    evaluator.verifiedQuality(
                            state, context, type -> assembler.actualValue(state, type, context));
            int moves =
                    best == null || !preferMoves(context)
                            ? 0
                            : Integer.compare(pool.movementCost(best), pool.movementCost(state));
            if (best == null
                    || moves > 0
                    || moves == 0
                            && (comparator.compare(quality, bestQuality) > 0
                                    || comparator.compare(quality, bestQuality) == 0
                                            && state.signature().compareTo(best.signature()) < 0)) {
                best = state.copy();
                bestQuality = quality;
            }
        }
        context.calculatorSession()
                .metrics()
                .recordStage(
                        context.request().isBackpackOnly()
                                ? "backpackConstruction"
                                : "reorganization",
                        started,
                        context);
        return best == null ? null : new PipelineResult(best, finalists);
    }

    public List<ReorganizationDrifUsage> usages(BuildState state, OptimizationContext context) {
        return new OwnedDrifPool(context).usages(state);
    }

    public List<BackpackDrifUsage> backpackUsages(BuildState state, OptimizationContext context) {
        return usages(state, context).stream()
                .map(
                        usage ->
                                new BackpackDrifUsage(
                                        usage.entryId(), usage.slotKey(), usage.drifIndex()))
                .toList();
    }

    public List<StatChange> statChanges(BuildState state, OptimizationContext context) {
        BuildState baseline = new OwnedDrifPool(context).baseline;
        var before = assembler.actualStats(baseline, context);
        var after = assembler.actualStats(state, context);
        return Arrays.stream(DRIF_BONUS_TYPE.values())
                .filter(
                        type ->
                                Math.abs(
                                                assembler.actualValue(state, type, context)
                                                        - assembler.actualValue(
                                                                baseline, type, context))
                                        > 0.000001)
                .map(
                        type ->
                                new StatChange(
                                        type.name(),
                                        before.getOrDefault(type.name(), "0"),
                                        after.getOrDefault(type.name(), "0")))
                .toList();
    }

    private void enumerate(
            BuildState state,
            int depth,
            List<Position> positions,
            Map<Position, List<Stone>> choices,
            OwnedDrifPool pool,
            OptimizationContext context,
            List<BuildState> candidates) {
        if (!context.beamSearchBudget().tryConsume()) return;
        if (constraints.missingRequired(state, pool) > positions.size() - depth) return;
        if (depth == positions.size()) {
            if (constraints.valid(state, pool, context)) {
                candidates.add(state.copy());
                if (candidates.size() > 128) {
                    candidates.sort(stateComparator(pool, context));
                    candidates.subList(64, candidates.size()).clear();
                }
            }
            return;
        }
        Position position = positions.get(depth);
        Map<Stone, Integer> available = pool.available(state);
        for (Stone stone : choices.get(position)) {
            if (available.getOrDefault(stone, 0) <= 0) continue;
            state.setPlacement(position.slot().key(), position.index(), placement(stone, context));
            if (constraints.withinMaximums(state, context)
                    && constraints.validSlot(state, position.slot(), context))
                enumerate(state, depth + 1, positions, choices, pool, context, candidates);
            state.setPlacement(position.slot().key(), position.index(), null);
        }
        enumerate(state, depth + 1, positions, choices, pool, context, candidates);
    }

    private void beam(
            List<Position> positions,
            Map<Position, List<Stone>> choices,
            OwnedDrifPool pool,
            OptimizationContext context,
            List<BuildState> candidates) {
        List<BuildState> beam = List.of(pool.fixed.copy());
        for (int depth = 0; depth < positions.size(); depth++) {
            Position position = positions.get(depth);
            // Reserve enough operations to finish all remaining sockets even for a large pool.
            int width =
                    Math.max(
                            1,
                            Math.min(
                                    BEAM_WIDTH,
                                    context.beamSearchBudget().remaining()
                                            / Math.max(
                                                    1,
                                                    (positions.size() - depth)
                                                            * (pool.supply.size() + 1))));
            Map<String, BuildState> next = new LinkedHashMap<>();
            for (BuildState state : beam.stream().limit(width).toList()) {
                next.putIfAbsent(state.signature(), state);
                Map<Stone, Integer> available = pool.available(state);
                for (Stone stone : choices.get(position)) {
                    if (available.getOrDefault(stone, 0) <= 0) continue;
                    if (!context.beamSearchBudget().tryConsume()) break;
                    BuildState candidate = state.copy();
                    candidate.setPlacement(
                            position.slot().key(), position.index(), placement(stone, context));
                    if (constraints.withinMaximums(candidate, context)
                            && constraints.validSlot(candidate, position.slot(), context))
                        next.putIfAbsent(candidate.signature(), candidate);
                }
            }
            int remainingPositions = positions.size() - depth - 1;
            beam =
                    next.values().stream()
                            .filter(
                                    state ->
                                            constraints.missingRequired(state, pool)
                                                    <= remainingPositions)
                            .sorted(partialComparator(pool, context))
                            .limit(BEAM_WIDTH)
                            .toList();
        }
        beam.stream()
                .filter(state -> constraints.valid(state, pool, context))
                .forEach(candidates::add);
    }

    private BuildState refine(BuildState seed, OwnedDrifPool pool, OptimizationContext context) {
        BuildState best = seed;
        boolean improved = true;
        while (improved && !context.refinementSearchBudget().exhausted()) {
            improved = false;
            BuildState next = best;
            for (int first = 0; first < pool.positions.size(); first++) {
                Position a = pool.positions.get(first);
                Map<Stone, Integer> available = pool.available(best);
                for (Stone stone : pool.supply.keySet()) {
                    if (available.getOrDefault(stone, 0) <= 0
                            || !constraints.fits(stone, a.slot(), context)) continue;
                    if (!context.refinementSearchBudget().tryConsume()) break;
                    BuildState candidate = best.copy();
                    candidate.setPlacement(a.slot().key(), a.index(), placement(stone, context));
                    if (constraints.valid(candidate, pool, context)
                            && stateComparator(pool, context).compare(candidate, next) < 0)
                        next = candidate;
                }
                if (!context.refinementSearchBudget().tryConsume()) break;
                BuildState removed = best.copy();
                removed.setPlacement(a.slot().key(), a.index(), null);
                if (constraints.valid(removed, pool, context)
                        && stateComparator(pool, context).compare(removed, next) < 0)
                    next = removed;
                for (int second = first + 1; second < pool.positions.size(); second++) {
                    if (!context.refinementSearchBudget().tryConsume()) break;
                    Position b = pool.positions.get(second);
                    BuildState candidate = best.copy();
                    Placement left = best.slots().get(a.slot().key()).get(a.index());
                    Placement right = best.slots().get(b.slot().key()).get(b.index());
                    candidate.setPlacement(a.slot().key(), a.index(), right);
                    candidate.setPlacement(b.slot().key(), b.index(), left);
                    if (constraints.valid(candidate, pool, context)
                            && stateComparator(pool, context).compare(candidate, next) < 0)
                        next = candidate;
                }
            }
            improved = next != best;
            best = next;
        }
        return best;
    }

    private Placement placement(Stone stone, OptimizationContext context) {
        return new Placement(context.drifs().get(stone.templateId()), stone.level(), false);
    }

    private boolean preferMoves(OptimizationContext context) {
        var options = context.request().getReorganization();
        return ReorganizationTaskRules.operational(options) && options.isPreferFewestMoves();
    }

    private Comparator<BuildState> stateComparator(
            OwnedDrifPool pool, OptimizationContext context) {
        var quality = evaluator.stateComparator(context);
        return preferMoves(context)
                ? Comparator.comparingInt((BuildState state) -> pool.movementCost(state))
                        .thenComparing(quality)
                : quality;
    }

    private Comparator<BuildState> partialComparator(
            OwnedDrifPool pool, OptimizationContext context) {
        return Comparator.comparingInt(
                        (BuildState state) -> constraints.missingRequired(state, pool))
                .thenComparingInt(pool::missingTargeted)
                .thenComparingInt(
                        state -> preferMoves(context) ? pool.partialMovementCost(state) : 0)
                .thenComparing(evaluator.stateComparator(context));
    }

    private void seedUnequipping(
            OwnedDrifPool pool, OptimizationContext context, List<BuildState> candidates) {
        var options = context.request().getReorganization();
        if (options == null || !options.isAllowUnequip()) return;
        for (Position position : pool.positions) {
            if (pool.original.slots().get(position.slot().key()).get(position.index()) == null)
                continue;
            if (!context.refinementSearchBudget().tryConsume()) return;
            BuildState candidate = pool.original.copy();
            candidate.setPlacement(position.slot().key(), position.index(), null);
            if (constraints.valid(candidate, pool, context)) candidates.add(candidate);
        }
    }

    private void seedSwaps(
            OwnedDrifPool pool, OptimizationContext context, List<BuildState> candidates) {
        for (int i = 0; i < pool.positions.size(); i++) {
            for (int j = i + 1; j < pool.positions.size(); j++) {
                if (!context.refinementSearchBudget().tryConsume()) return;
                Position a = pool.positions.get(i), b = pool.positions.get(j);
                BuildState candidate = pool.original.copy();
                Placement left = candidate.slots().get(a.slot().key()).get(a.index());
                Placement right = candidate.slots().get(b.slot().key()).get(b.index());
                candidate.setPlacement(a.slot().key(), a.index(), right);
                candidate.setPlacement(b.slot().key(), b.index(), left);
                if (constraints.valid(candidate, pool, context)) candidates.add(candidate);
            }
        }
    }
}
