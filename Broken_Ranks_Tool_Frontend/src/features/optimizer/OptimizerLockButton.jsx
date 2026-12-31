const OptimizerLockButton = ({
    locked,
    onClick,
    title,
    ariaLabel,
    disabled = false,
    small = false,
    className,
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-pressed={Boolean(locked)}
        className={className}
    >
        <svg
            className={small ? "h-3 w-3" : "h-3.5 w-3.5"}
            fill={locked ? "currentColor" : "none"}
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d={
                    locked
                        ? "M7 10V7a5 5 0 0110 0v3m-11 0h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
                        : "M8 10V7a4 4 0 118 0m-10 3h12a2 2 0 012 2v7H4v-7a2 2 0 012-2z"
                }
            />
        </svg>
    </button>
);

export default OptimizerLockButton;
