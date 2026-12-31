import { useMemo } from "react";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useOptimizerLabels } from "../../optimizer/useOptimizerLabels";
import DrifProfile from "./DrifProfile";
import DrifComparisonTable from "./DrifComparisonTable";

// Preserve the build association while counting the remaining copies by size.
const createOutsideSizeEntries = (builds) =>
    builds.flatMap((build) =>
        build.entries.map((entry) => ({
            id: entry.id,
            name: entry.name,
            bonusType: entry.bonusType,
            bonusLabel: entry.bonusLabel,
            category: entry.category,
            size: entry.size,
            locationsByBuild: [{ id: build.id, locations: entry.locations }],
        }))
    );

/** Compact profile and size breakdowns for shared and remaining drifs. */
const DrifComposition = ({ analysis, comparisonStyle }) => {
    const { t } = useTranslation();
    const { mode: nameMode } = useOptimizerLabels();
    const outsideRows = useMemo(
        () => createOutsideSizeEntries(analysis.outsideCommon),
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
                </div>
                <DrifComparisonTable
                    builds={analysis.builds}
                    entries={analysis.common}
                    nameMode={nameMode}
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
                    nameMode={nameMode}
                    outside
                    comparisonStyle={comparisonStyle}
                    emptyLabel="Brak różnic w drifach."
                />
            </section>
        </div>
    );
};

export default DrifComposition;
