package pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicReferenceArray;
import lombok.experimental.UtilityClass;

/** Parses catalogue modifiers consistently for validation and both calculation models. */
@UtilityClass
public class ModifierNumbers {
    // Catalogue numbers repeat across thousands of prepared calculations. A fixed-size,
    // collision-replacing cache retains only small, valid immutable values.
    private static final int CACHE_SIZE = 256;
    private static final AtomicReferenceArray<ParsedNumber> CACHE =
            new AtomicReferenceArray<>(CACHE_SIZE);

    private record ParsedNumber(String source, BigDecimal value) {}

    public static BigDecimal decimal(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Brak wartości katalogowej: " + field);
        }
        int index = value.length() <= 32 ? value.hashCode() & (CACHE_SIZE - 1) : -1;
        if (index >= 0) {
            ParsedNumber cached = CACHE.get(index);
            if (cached != null && cached.source().equals(value)) {
                return cached.value();
            }
        }
        try {
            BigDecimal parsed = new BigDecimal(value.replace("%", "").replace(",", ".").trim());
            finite(parsed.doubleValue(), field);
            if (index >= 0) {
                CACHE.set(index, new ParsedNumber(value, parsed));
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException(
                    "Niepoprawna wartość katalogowa: " + field, exception);
        }
    }

    public static double parse(String value, String field) {
        return decimal(value, field).doubleValue();
    }

    public static double finite(double value, String field) {
        if (!Double.isFinite(value)) {
            throw new IllegalArgumentException("Nieskończona wartość katalogowa: " + field);
        }
        return value;
    }
}
