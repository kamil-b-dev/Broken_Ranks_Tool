import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ReorganizationGoalsPanel from "./ReorganizationGoalsPanel";
import { builderCatalog } from "../../../test/fixtures/equipment/builderCatalog";

vi.mock("../../../shared/state/EquipmentContext", () => ({
    useEquipment: () => ({
        requestData: {
            slots: {
                helmet: { itemId: 1, drifIds: [60], drifLevels: { 0: 2 } },
                armor: { itemId: 2, drifIds: [60], drifLevels: { 0: 1 } },
            },
        },
        data: builderCatalog,
        gameRules: builderCatalog.gameRules,
        stats: { CRITICAL_CHANCE: "62%" },
        backpack: [
            { id: "chosen", kind: "DRIF", templateId: 60, level: 6 },
            { id: "second", kind: "DRIF", templateId: 60, level: 4 },
            { id: "third", kind: "DRIF", templateId: 60, level: 3 },
        ],
        lockedSlots: [],
        lockedDrifs: {},
    }),
}));
const View = ({ initialReorganization = {} }) => {
    const [settings, onChange] = useState({ reorganization: initialReorganization });
    return <ReorganizationGoalsPanel settings={settings} onChange={onChange} />;
};
describe("operational reorganization goals", () => {
    it("shows modifier protections in a table with one shared loss heading and unique input labels", () => {
        render(<View />);
        fireEvent.click(screen.getByText("Ustawienia zaawansowane"));
        expect(screen.getAllByText("Dopuszczalny spadek (p.p.)")).toHaveLength(1);
        expect(screen.getByRole("columnheader", { name: "Chroń mod" })).toBeInTheDocument();
        const loss = screen.getByRole("spinbutton", { name: /Dopuszczalny spadek dla:/ });
        fireEvent.change(loss, { target: { value: "2.5" } });
        expect(loss).toHaveValue(2.5);
    });
    it("offers three concrete tasks without a modifier objective or pool summary", () => {
        render(<View />);
        expect(screen.getByRole("button", { name: "Ulepsz drify" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
        expect(screen.getByRole("button", { name: "Wstaw drif" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Zwolnij miejsce" })).toBeInTheDocument();
        expect(screen.queryByLabelText("Mod do poprawy")).not.toBeInTheDocument();
        expect(screen.queryByText("Pula drifów")).not.toBeInTheDocument();
        expect(
            screen.queryByLabelText("Dołącz zaznaczone drify z plecaka")
        ).not.toBeInTheDocument();
        expect(screen.queryByLabelText("Jak najmniej przełożeń")).not.toBeInTheDocument();
        expect(screen.getByLabelText("Maksymalna liczba przełożeń")).toHaveValue(50);
        expect(
            screen.getByLabelText("Pozwól odkładać założone drify do plecaka")
        ).not.toBeChecked();
    });
    it("adds another distinct stone and preserves an incomplete numeric draft", () => {
        render(<View />);
        expect(screen.getByLabelText("Docelowy poziom")).toHaveValue(6);
        fireEvent.change(screen.getByLabelText("Docelowy poziom"), { target: { value: "" } });
        expect(screen.getByLabelText("Docelowy poziom")).toHaveValue(null);
        fireEvent.change(screen.getByLabelText("Docelowy poziom"), { target: { value: "5" } });
        fireEvent.click(screen.getByRole("button", { name: "+ Dodaj ulepszenie" }));
        expect(
            screen.getAllByLabelText("Kamień do ulepszenia").map((select) => select.value)
        ).toEqual(["helmet:0", "armor:0"]);
        expect(screen.queryByLabelText("Szukaj najwyższego poziomu")).not.toBeInTheDocument();
        fireEvent.click(screen.getByLabelText("Usuń ulepszenie 2"));
        expect(screen.getByLabelText("Docelowy poziom")).toHaveValue(5);
    });
    it("selects an exact loose backpack occurrence and independent capacity/socket requirements", () => {
        render(<View />);
        fireEvent.click(screen.getByRole("button", { name: "Wstaw drif" }));
        fireEvent.change(screen.getByLabelText("Drif z plecaka"), { target: { value: "chosen" } });
        expect(screen.getByLabelText("Drif z plecaka")).toHaveValue("chosen");
        fireEvent.click(screen.getByRole("button", { name: "Zwolnij miejsce" }));
        expect(screen.getByLabelText("Wymagane wolne gniazda")).toHaveValue(1);
        expect(screen.getByLabelText("Wymagana wolna pojemność")).toHaveValue(0);
        expect(screen.getByLabelText("Obecne miejsce w przedmiocie")).toHaveTextContent(
            /Wolne gniazda2\/3.*Wolna pojemność8\/12/
        );
    });
    it("keeps targeted insertion separate from saved upgrades and retains capped protections", () => {
        render(<View initialReorganization={{ includeUpgrades: true, targetLevel: 5 }} />);
        fireEvent.change(screen.getByRole("spinbutton", { name: /Dopuszczalny spadek dla:/ }), {
            target: { value: "3" },
        });
        expect(screen.getByText(/Obecnie: 62%/)).toHaveTextContent("Minimum: 57%");
        fireEvent.click(screen.getByRole("button", { name: "Wstaw drif" }));
        fireEvent.change(screen.getByLabelText("Przedmiot docelowy"), {
            target: { value: "armor" },
        });
        expect(screen.getByLabelText("Przedmiot docelowy")).toHaveValue("armor");
        expect(screen.queryByLabelText("Ulepsz również założone drify")).not.toBeInTheDocument();
        expect(screen.queryByLabelText("Kamień do ulepszenia")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Ulepsz drify" }));
        expect(screen.getByLabelText("Kamień do ulepszenia")).toBeInTheDocument();
        expect(screen.getByLabelText("Docelowy poziom")).toHaveValue(5);
    });
    it("shares the settings across separate desktop operation and constraints surfaces", () => {
        const SplitView = () => {
            const [settings, onChange] = useState({ reorganization: {} });
            return (
                <>
                    <ReorganizationGoalsPanel
                        section="operations"
                        settings={settings}
                        onChange={onChange}
                    />
                    <ReorganizationGoalsPanel
                        section="constraints"
                        settings={settings}
                        onChange={onChange}
                    />
                </>
            );
        };
        render(<SplitView />);
        const limit = screen.getByLabelText("Maksymalna liczba przełożeń");
        expect(limit).toBeVisible();
        expect(screen.getAllByLabelText("Maksymalna liczba przełożeń")).toHaveLength(1);
        expect(screen.queryByText("Ustawienia zaawansowane")).not.toBeInTheDocument();
        fireEvent.change(limit, { target: { value: "7" } });
        fireEvent.click(screen.getByRole("button", { name: "Zwolnij miejsce" }));
        expect(limit).toHaveValue(7);
        expect(screen.getByLabelText("Wymagane wolne gniazda")).toBeVisible();
    });

    it("lets the player edit a move limit from 1 to 50 without resetting an incomplete value", () => {
        render(<View />);
        const limit = screen.getByLabelText("Maksymalna liczba przełożeń");
        expect(limit).toHaveAttribute("min", "1");
        expect(limit).toHaveAttribute("max", "50");
        fireEvent.change(limit, { target: { value: "1" } });
        expect(limit).toHaveValue(1);
        fireEvent.change(limit, { target: { value: "" } });
        expect(limit).toHaveValue(null);
        fireEvent.change(limit, { target: { value: "50" } });
        expect(limit).toHaveValue(50);
    });
    it("edits multiple distinct backpack occurrences and removes only the chosen insertion", () => {
        render(<View />);
        fireEvent.click(screen.getByRole("button", { name: "Wstaw drif" }));
        fireEvent.change(screen.getByLabelText("Drif z plecaka"), { target: { value: "chosen" } });
        fireEvent.click(screen.getByRole("button", { name: "+ Dodaj wstawienie" }));
        expect(screen.getAllByLabelText("Drif z plecaka").map((select) => select.value)).toEqual([
            "chosen",
            "second",
        ]);
        fireEvent.change(screen.getAllByLabelText("Drif z plecaka")[1], {
            target: { value: "third" },
        });
        fireEvent.change(screen.getAllByLabelText("Przedmiot docelowy")[1], {
            target: { value: "armor" },
        });
        expect(screen.getAllByLabelText("Drif z plecaka")[1]).toHaveValue("third");
        expect(screen.getAllByLabelText("Przedmiot docelowy")[1]).toHaveValue("armor");
        fireEvent.click(screen.getByLabelText("Usuń wstawienie 2"));
        expect(screen.getByLabelText("Drif z plecaka")).toHaveValue("chosen");
    });
    it("edits reserved item, capacity and sockets independently", () => {
        render(<View />);
        fireEvent.click(screen.getByRole("button", { name: "Zwolnij miejsce" }));
        fireEvent.change(screen.getByLabelText("Przedmiot"), { target: { value: "armor" } });
        fireEvent.change(screen.getByLabelText("Wymagane wolne gniazda"), {
            target: { value: "2" },
        });
        fireEvent.change(screen.getByLabelText("Wymagana wolna pojemność"), {
            target: { value: "6" },
        });
        expect(screen.getByLabelText("Przedmiot")).toHaveValue("armor");
        expect(screen.getByLabelText("Wymagane wolne gniazda")).toHaveValue(2);
        expect(screen.getByLabelText("Wymagana wolna pojemność")).toHaveValue(6);
    });
});
