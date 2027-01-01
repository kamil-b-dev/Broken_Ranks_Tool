import { stoneModifierAttrs } from "../../shared/ui/modifierPresentation";
import CategoryIcon from "../../shared/ui/CategoryIcon";
import OptimizerLockButton from "./OptimizerLockButton";
import { useOptimizerLabelContext } from "./optimizerLabelContext";

/** A single socket, preserving its original index for lock changes. */
const OptimizerLockDrif = ({
    drif,
    index,
    slotKey,
    slotLabel,
    locked,
    slotLocked,
    onToggle,
    t,
    splitLabel = false,
}) => {
    const { getDrifName } = useOptimizerLabelContext();
    const name = drif ? getDrifName(drif, drif.name) : "";
    const label = drif ? name + " (" + drif.size + ")" : t("Pusty drif");
    const inherited = slotLocked && !locked;
    const action = t(
        slotLocked
            ? locked
                ? "Zablokowany osobno i przez slot"
                : "Zablokowany przez slot"
            : locked
              ? "Odblokuj drif"
              : "Zablokuj drif"
    );

    return (
        <div
            className={
                "optimizer-lock-drif" +
                (locked ? " optimizer-lock-drif-locked" : "") +
                (inherited ? " optimizer-lock-drif-inherited" : "")
            }
            data-category={drif?.category?.toLowerCase()}
        >
            <span className="optimizer-lock-drif-copy">
                <CategoryIcon
                    kind="drif"
                    category={drif?.category}
                    className="optimizer-lock-drif-category-icon"
                />
                <span {...stoneModifierAttrs(drif)} title={label}>
                    {splitLabel && drif ? (
                        <>
                            <b>{name}</b>
                            <small>{drif.size}</small>
                        </>
                    ) : (
                        label
                    )}
                </span>
            </span>
            {drif && (
                <OptimizerLockButton
                    small
                    kind={inherited ? "inherited" : "drif"}
                    locked={locked}
                    disabled={slotLocked}
                    title={action}
                    ariaLabel={
                        slotLabel
                            ? action + ": " + name + ", " + slotLabel + ", " + (index + 1)
                            : undefined
                    }
                    onClick={() => onToggle(slotKey, index)}
                />
            )}
        </div>
    );
};

export default OptimizerLockDrif;
