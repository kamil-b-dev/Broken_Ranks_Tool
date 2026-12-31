/** A shield protects an entire slot; a padlock protects one drif. */
export const OptimizerLockGlyph = ({ kind = "drif", locked = false, small = false }) => (
    <svg
        className={small ? "h-3 w-3" : "h-3.5 w-3.5"}
        fill={kind !== "inherited" && locked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 24 24"
        aria-hidden="true"
    >
        {kind === "slot" ? (
            <>
                <path d="M12 2.5 20 6v5.5c0 5-3.5 8.5-8 10.5-4.5-2-8-5.5-8-10.5V6z" />
                {locked && <path d="m8.5 12 2.2 2.2 4.8-5" fill="none" stroke="#17100a" />}
            </>
        ) : kind === "inherited" ? (
            <path d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.7 1.7M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.7-1.7" />
        ) : (
            <path
                d={
                    locked
                        ? "M7 10V7a5 5 0 0110 0v3m-11 0h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
                        : "M8 10V7a4 4 0 118 0m-10 3h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
                }
            />
        )}
    </svg>
);

const OptimizerLockButton = ({
    locked,
    onClick,
    title,
    ariaLabel,
    disabled = false,
    small = false,
    kind = "drif",
    className,
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-pressed={kind === "inherited" ? undefined : Boolean(locked)}
        data-lock-kind={kind}
        className={className}
    >
        <OptimizerLockGlyph kind={kind} locked={locked} small={small} />
    </button>
);

export default OptimizerLockButton;
