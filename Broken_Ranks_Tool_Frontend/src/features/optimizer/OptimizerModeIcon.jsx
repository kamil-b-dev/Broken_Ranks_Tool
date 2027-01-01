/** Three original, compact workshop emblems drawn on the same 24-unit grid.
 * No font glyphs, raster files, or additional requests. The button describes
 * each operation, so the emblem itself is intentionally decorative.
 */
export default function OptimizerModeIcon({ mode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="square"
            strokeLinejoin="bevel"
            aria-hidden="true"
            focusable="false"
            data-mode-icon={mode}
        >
            {mode === "BUILD_FROM_SCRATCH" && (
                <>
                    <path d="M12 2.5 20.5 9 12 21.5 3.5 9 12 2.5Z" />
                    <path d="M3.5 9h17M12 2.5 8 9l4 12.5L16 9 12 2.5Z" />
                </>
            )}
            {mode === "ADVISOR" && (
                <>
                    <path d="M12 5.5V20M12 5.5C9 5 6.5 3.5 3 4v14c3.5-.5 6 1 9 2 3-1 5.5-2.5 9-2V4c-3.5-.5-6 1-9 1.5Z" />
                    <path d="m6 9 3 1M6 13l3 1m6-4 3-1m-3 5 3-1" />
                </>
            )}
            {mode === "REORGANIZE" && (
                <>
                    <path d="m7 4 3 4-3 4-3-4 3-4Zm10 8 3 4-3 4-3-4 3-4Z" />
                    <path d="M13 5h6v5m-3-3 3 3 3-3M11 19H5v-5m3 3-3-3-3 3" />
                </>
            )}
        </svg>
    );
}
