package pl.brokenranks.tool.broken_ranks_tool.optimization.engine.model;

import java.util.AbstractList;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.RandomAccess;

/** Mutable candidate equipment state with lazily cached stable slot signatures. */
public final class BuildState {
    private final Map<String, List<Placement>> slots = new HashMap<>();
    private final Map<String, List<Placement>> readOnlySlots = Collections.unmodifiableMap(slots);
    private String cachedSignature;
    private List<String> sortedSlotKeys;

    public Map<String, List<Placement>> slots() {
        return readOnlySlots;
    }

    /** Replaces a slot with an owned copy, including null entries for empty sockets. */
    public void putSlot(String slotKey, List<Placement> placements) {
        Objects.requireNonNull(slotKey, "slotKey");
        if (slots.put(slotKey, new SlotPlacements(new ArrayList<>(placements))) == null)
            sortedSlotKeys = null;
        cachedSignature = null;
    }

    public BuildState copy() {
        BuildState copy = new BuildState();
        slots.forEach((key, slot) -> copy.slots.put(key, ((SlotPlacements) slot).share()));
        copy.cachedSignature = cachedSignature;
        copy.sortedSlotKeys = sortedSlotKeys;
        return copy;
    }

    public String signature() {
        if (cachedSignature == null) {
            if (sortedSlotKeys == null) {
                sortedSlotKeys = slots.keySet().stream().sorted().toList();
            }
            StringBuilder signature = new StringBuilder(128);
            for (String key : sortedSlotKeys) {
                if (!signature.isEmpty()) signature.append('|');
                signature
                        .append(key)
                        .append(':')
                        .append(((SlotPlacements) slots.get(key)).signature());
            }
            cachedSignature = signature.toString();
        }
        return cachedSignature;
    }

    public void setPlacement(String slotKey, int index, Placement placement) {
        ((SlotPlacements) slots.get(slotKey)).setOwned(index, placement);
        cachedSignature = null;
    }

    /**
     * A live read-only list per state. Forks share its backing array until the first
     * mutation, after which only the modified slot is detached. Placement values
     * and their catalogue templates are already shared read-only by convention.
     */
    private static final class SlotPlacements extends AbstractList<Placement>
            implements RandomAccess {
        private List<Placement> values;
        private boolean shared;
        private String cachedSignature;

        SlotPlacements(List<Placement> values) {
            this.values = values;
        }

        SlotPlacements share() {
            shared = true;
            SlotPlacements copy = new SlotPlacements(values);
            copy.shared = true;
            copy.cachedSignature = cachedSignature;
            return copy;
        }

        @Override
        public Placement get(int index) {
            return values.get(index);
        }

        @Override
        public int size() {
            return values.size();
        }

        @Override
        public void clear() {
            throw new UnsupportedOperationException();
        }

        void setOwned(int index, Placement placement) {
            if (shared) {
                values = new ArrayList<>(values);
                shared = false;
            }
            values.set(index, placement);
            cachedSignature = null;
        }

        String signature() {
            if (cachedSignature == null) {
                StringBuilder signature = new StringBuilder(32);
                for (int index = 0; index < values.size(); index++) {
                    if (index > 0) signature.append(',');
                    Placement placement = values.get(index);
                    if (placement == null) signature.append('_');
                    else {
                        Long id = placement.drif().getId();
                        if (id == null) signature.append("null");
                        else signature.append(id.longValue());
                        signature.append('@').append(placement.level());
                    }
                }
                cachedSignature = signature.toString();
            }
            return cachedSignature;
        }
    }
}
