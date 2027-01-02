import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { downloadBuildText } from "../builds/buildDownloads";
import OptimizerDraftRecovery from "./OptimizerDraftRecovery";

vi.mock("../builds/buildDownloads", () => ({ downloadBuildText: vi.fn() }));

it("offers the exact original draft for download and can dismiss the warning", () => {
    const raw = '{"version":1,"value":{"format":"future"}}';
    const onDismiss = vi.fn();
    const { rerender } = render(<OptimizerDraftRecovery raw={raw} onDismiss={onDismiss} />);
    fireEvent.click(
        screen.getByRole("button", { name: "Pobierz oryginalny szkic optymalizatora" })
    );
    expect(downloadBuildText).toHaveBeenCalledWith(
        raw,
        "broken-ranks-optimizer-draft-recovery.json"
    );
    fireEvent.click(screen.getByRole("button", { name: "Zamknij komunikat" }));
    expect(onDismiss).toHaveBeenCalledOnce();
    rerender(<OptimizerDraftRecovery raw={null} onDismiss={onDismiss} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("reports a failed download", () => {
    downloadBuildText.mockImplementationOnce(() => {
        throw new Error("blocked");
    });
    render(<OptimizerDraftRecovery raw="original" onDismiss={() => {}} />);
    fireEvent.click(
        screen.getByRole("button", { name: "Pobierz oryginalny szkic optymalizatora" })
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Nie udało się pobrać kopii danych");
});
