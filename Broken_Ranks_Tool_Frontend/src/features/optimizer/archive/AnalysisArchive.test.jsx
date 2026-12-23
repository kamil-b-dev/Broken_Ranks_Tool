import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import AnalysisArchive from "./AnalysisArchive";
import OptimizerReportViews from "../OptimizerReportViews";
import { ANALYSIS_ARCHIVE_KEY, readAnalysisArchive } from "./analysisArchiveStorage";
import { downloadBuildText } from "../../builds/buildDownloads";

vi.mock("../../builds/buildDownloads", () => ({ downloadBuildText: vi.fn() }));
vi.mock("../OptimizerReportColumn", () => ({
    default: ({ displayedVariant, onSelectVariant }) => (
        <div>
            <span>{displayedVariant?.label}</span>
            <button onClick={() => onSelectVariant(null, 1)}>Następny wariant</button>
        </div>
    ),
}));
beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
});
const document = {
    input: { payload: { build: { requestData: { slots: { helmet: { itemId: 1 } } } } } },
    status: { mode: "ADVISOR", nextVariants: [{ label: "Pierwszy" }, { label: "Drugi" }] },
};

it("saves a complete analysis, opens both variants, exports it and removes the saved copy", async () => {
    render(
        <OptimizerReportViews
            archive={
                <AnalysisArchive document={document} data={{ items: [{ id: 1, name: "Hełm" }] }} />
            }
        >
            <p>Aktualny wynik</p>
        </OptimizerReportViews>
    );
    expect(screen.getByText("Aktualny wynik")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Zapisz pełną analizę" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Archiwum analiz" }));
    fireEvent.click(screen.getByText("Zapisz pełną analizę"));
    const saved = await screen.findByRole("button", { name: /Doradca/ });
    expect(readAnalysisArchive()[0].document).toEqual(document);
    fireEvent.click(saved);
    expect(saved).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Pierwszy")).toBeInTheDocument();
    expect(screen.getByText(/Hełm: Hełm · 1★/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Następny wariant"));
    expect(screen.getByText("Drugi")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Raport", exact: true }));
    expect(screen.getByText("Aktualny wynik")).toBeVisible();
    expect(screen.getByText("Drugi")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Archiwum analiz" }));
    expect(screen.getByText("Drugi")).toBeVisible();
    fireEvent.click(screen.getByText("Pobierz analizę"));
    expect(JSON.parse(downloadBuildText.mock.calls[0][0]).document).toEqual(document);
    fireEvent.click(screen.getByText("Usuń analizę"));
    expect(readAnalysisArchive()).toHaveLength(1);
    fireEvent.click(screen.getByText("Anuluj"));
    expect(readAnalysisArchive()).toHaveLength(1);
    fireEvent.click(screen.getByText("Usuń analizę"));
    fireEvent.click(screen.getByText("Potwierdź usunięcie"));
    await waitFor(() => expect(readAnalysisArchive()).toEqual([]));
    expect(screen.queryByText("Zapisany wynik analizy")).not.toBeInTheDocument();
});

it("preserves corrupt archive bytes before enabling writes again", async () => {
    localStorage.setItem(ANALYSIS_ARCHIVE_KEY, "{broken");
    render(<AnalysisArchive document={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("uszkodzone");
    expect(screen.getByText("Zapisz pełną analizę")).toBeDisabled();
    fireEvent.click(screen.getByText("Pobierz kopię archiwum"));
    expect(downloadBuildText).toHaveBeenCalledWith("{broken", "analysis-recovery.json");
    fireEvent.click(screen.getByText("Zachowaj kopię i odblokuj archiwum"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    const backup = Object.keys(localStorage).find((key) =>
        key.startsWith(ANALYSIS_ARCHIVE_KEY + ".recovery.")
    );
    expect(localStorage.getItem(backup)).toBe("{broken");
});

it("reports a full archive without dropping existing analyses", async () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
        id: String(index),
        savedAt: "2026-11-14",
        document,
    }));
    localStorage.setItem(ANALYSIS_ARCHIVE_KEY, JSON.stringify({ version: 1, entries }));
    render(<AnalysisArchive document={document} />);
    expect(screen.getByText("100 / 100")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Zapisz pełną analizę"));
    expect(await screen.findByRole("alert")).toHaveTextContent("mieści 100 analiz");
    expect(readAnalysisArchive()).toHaveLength(100);
});

it("filters by mode, shows no-result and opens and closes archive previews", () => {
    const records = [
        { id: "a", savedAt: "2026-12-01", document },
        {
            id: "b",
            savedAt: "2026-12-02",
            document: { ...document, status: { ...document.status, mode: "REORGANIZE" } },
        },
    ];
    localStorage.setItem(ANALYSIS_ARCHIVE_KEY, JSON.stringify({ version: 1, entries: records }));
    render(<AnalysisArchive document={null} />);
    const filter = screen.getByRole("combobox", { name: "Tryb analizy" });
    fireEvent.change(filter, { target: { value: "ADVISOR" } });
    expect(screen.queryByRole("button", { name: /Reorganizacja/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Doradca/ }));
    expect(screen.getByText("Zapisany wynik analizy")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij podgląd" }));
    expect(screen.queryByText("Zapisany wynik analizy")).not.toBeInTheDocument();
    fireEvent.change(filter, { target: { value: "BUILD_FROM_SCRATCH" } });
    expect(screen.getByText("Brak analiz w tym trybie.")).toBeVisible();
    fireEvent.change(filter, { target: { value: "" } });
    expect(screen.getByRole("button", { name: /Reorganizacja/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Doradca/ })).toBeVisible();
    expect(readAnalysisArchive()).toEqual(records);
});

it("restores an analysis from a chosen file and exports the archive", async () => {
    const record = { id: "old", savedAt: "2026-11-16", document };
    render(<AnalysisArchive document={null} />);
    const file = { size: 200, text: async () => JSON.stringify(record) };
    fireEvent.click(screen.getByRole("button", { name: "Wczytaj analizy" }));
    fireEvent.change(screen.getByLabelText("Plik analiz"), { target: { files: [file] } });
    const restored = await screen.findByRole("button", { name: /Doradca/ });
    expect(readAnalysisArchive()).toEqual([record]);
    fireEvent.click(restored);
    expect(screen.getByText("Pierwszy")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Pobierz całe archiwum analiz"));
    expect(downloadBuildText).toHaveBeenCalledWith(
        JSON.stringify({ version: 1, entries: [record] }),
        "broken-ranks-analysis-archive.json"
    );
});

it("reports a failed export if storage becomes damaged after rendering", async () => {
    localStorage.setItem(
        ANALYSIS_ARCHIVE_KEY,
        JSON.stringify({ version: 1, entries: [{ id: "old", savedAt: "2026-11-16", document }] })
    );
    render(<AnalysisArchive document={null} />);
    localStorage.setItem(ANALYSIS_ARCHIVE_KEY, "{broken");
    fireEvent.click(screen.getByText("Pobierz całe archiwum analiz"));
    expect(await screen.findByRole("alert")).toHaveTextContent("uszkodzone");
    expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe("{broken");
});
