package pl.brokenranks.tool.broken_ranks_tool.equipment.domain.rules;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class ModifierNumbersTests {
    @Test
    void parsesExactValuesEvenWhenCacheEntriesCollideOrAreReplaced() {
        IntStream.range(0, 2048)
                .parallel()
                .forEach(
                        i -> {
                            String input = i + ",1250%";
                            assertEquals(
                                    new BigDecimal(i + ".1250"),
                                    ModifierNumbers.decimal(input, "test"));
                            assertEquals(
                                    new BigDecimal("-0.500"),
                                    ModifierNumbers.decimal(" -0,500% ", "test"));
                        });
    }

    @Test
    void invalidNumbersKeepTheCurrentFieldAndLargeValuesAreStillSupported() {
        for (String field : new String[] {"first", "second"}) {
            assertEquals(
                    "Niepoprawna wartość katalogowa: " + field,
                    assertThrows(
                                    IllegalArgumentException.class,
                                    () -> ModifierNumbers.decimal("invalid", field))
                            .getMessage());
            assertEquals(
                    "Nieskończona wartość katalogowa: " + field,
                    assertThrows(
                                    IllegalArgumentException.class,
                                    () -> ModifierNumbers.decimal("1e400", field))
                            .getMessage());
        }
        String exact = "0.1234567890123456789012345678901234567890";
        assertEquals(new BigDecimal(exact), ModifierNumbers.decimal(exact, "test"));
    }
}
