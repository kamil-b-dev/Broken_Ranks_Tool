import { useMemo } from "react";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { DRIF_SIZE_ORDER } from "../../../shared/domain/equipment/drifCategories";
import DrifProfile from "./DrifProfile";
import DrifComparisonTable from "./DrifComparisonTable";

// Align copies outside the shared core by drif template, not by build position.
const createOutsideCommonRows = (builds) => {
    const rows = new Map();
    builds.forEach((build) => {
        build.entries.forEach((entry) => {
            const row = rows.get(entry.id) || { ...entry, locationsByBuild: [] };
            row.locationsByBuild.push({ id: build.id, locations: entry.locations });
            rows.set(entry.id, row);
        });
    });
    return [...rows.values()].sort(
        (left, right) =>
            DRIF_SIZE_ORDER.indexOf(left.size) - DRIF_SIZE_ORDER.indexOf(right.size) ||
            left.name.localeCompare(right.name, "pl")
    );
};

/** Compact profile and aligned tables for shared and remaining drifs. */
const DrifComposition = ({ analysis, comparisonStyle }) => {
    const { t } = useTranslation();
    const outsideRows = useMemo(
        () => createOutsideCommonRows(analysis.outsideCommon),
        [analysis.outsideCommon]
    );
    return (
        <div className="build-drif-analysis">
            <DrifProfile builds={analysis.builds} comparisonStyle={comparisonStyle} />
            <section className="build-drif-common">
                <div className="build-drif-analysis-heading">
                    <span>
                        <strong>{t("Część wspólna")}</strong>
                    </span>
                    <em>{t(analysis.common.reduce((sum, entry) => sum + entry.count, 0))}</em>
                </div>
                <DrifComparisonTable
                    builds={analysis.builds}
                    entries={analysis.common}
                    comparisonStyle={comparisonStyle}
                    emptyLabel="Brak wspólnych drifów we wszystkich buildach."
                />
            </section>
            <section className="build-drif-unique">
                <div className="build-drif-analysis-heading">
                    <span>
                        <strong>{t("Poza wspólną częścią")}</strong>
                    </span>
                </div>
                <DrifComparisonTable
                    builds={analysis.builds}
                    entries={outsideRows}
                    outside
                    comparisonStyle={comparisonStyle}
                    emptyLabel="Brak różnic w drifach."
                />
            </section>
        </div>
    );
};

export default DrifComposition;
