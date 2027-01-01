import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ReorganizationReport from "./ReorganizationReport";
import ReorganizationUndo from "./ReorganizationUndo";

const report = (overrides = {}) => ({
    moves: [],
    capacities: [],
    upgrades: [],
    itemNames: { helmet: "Hełm podróżnika" },
    ...overrides,
});

describe("reorganization instructions", () => {
    it("renders no result before a report exists", () => {
        const { container } = render(<ReorganizationReport />);
        expect(container).toBeEmptyDOMElement();
    });
    it("shows temporary storage requirements before ordered moves and the final upgrade", () => {
        render(
            <ReorganizationReport
                report={report({
                    sequence: {
                        extraSlotsNeeded: 1,
                        operations: [
                            {
                                kind: "REMOVE",
                                temporary: true,
                                name: "Band",
                                size: "SUBDRIF",
                                level: 2,
                                from: "helmet:0",
                            },
                            {
                                kind: "MOVE",
                                name: "Regen",
                                size: "BIDRIF",
                                level: 6,
                                from: "armor:1",
                                to: "helmet:0",
                            },
                            {
                                kind: "INSERT",
                                name: "Band",
                                size: "SUBDRIF",
                                level: 2,
                                to: "armor:1",
                            },
                            {
                                kind: "UPGRADE",
                                name: "Band",
                                level: 2,
                                targetName: "Band",
                                targetLevel: 11,
                                to: "armor:1",
                            },
                            {
                                kind: "REMOVE",
                                temporary: false,
                                name: "Nieużyty",
                                size: "SUBDRIF",
                                level: 1,
                                from: "boots:0",
                            },
                        ],
                    },
                    reservationSummary: { label: "Hełm", freeSockets: 2, freeCapacity: 8 },
                    capacities: [{ slot: "Hełm", before: 4, after: 1, capacity: 12 }],
                })}
                statChanges={[{ statKey: "CRITICAL_CHANCE", finalValue: "8%", variantValue: "9%" }]}
                translations={{ CRITICAL_CHANCE: "Szansa na krytyk" }}
            />
        );
        const section = screen.getByRole("region", { name: "Wynik reorganizacji" });
        const instruction = within(section).getAllByRole("list")[0];
        const steps = within(instruction).getAllByRole("listitem");
        expect(steps).toHaveLength(5);
        expect(within(steps[0]).getByText("Wyjmij tymczasowo")).toBeVisible();
        expect(within(steps[0]).getByText("Band (SUBDRIF, 2 lvl)")).toBeVisible();
        expect(steps[0].querySelector(".reorganization-route-from")).toHaveTextContent(
            "Hełm · Hełm podróżnika, gniazdo 1"
        );
        expect(steps[0].querySelector(".reorganization-route-to")).toHaveTextContent("Plecak");
        expect(within(steps[1]).getByText("Przenieś")).toBeVisible();
        expect(within(steps[1]).getByText("Regen (BIDRIF, 6 lvl)")).toBeVisible();
        expect(steps[1].querySelector(".reorganization-route-from")).toHaveTextContent(
            "Zbroja, gniazdo 2"
        );
        expect(steps[1].querySelector(".reorganization-route-to")).toHaveTextContent("Hełm");
        expect(within(steps[2]).getByText("Wstaw")).toBeVisible();
        expect(steps[2].querySelector(".reorganization-route-from")).toHaveTextContent("Plecak");
        expect(steps[2].querySelector(".reorganization-route-to")).toHaveTextContent(
            "Zbroja, gniazdo 2"
        );
        expect(within(steps[3]).getByText("Po przełożeniu ulepsz:")).toBeVisible();
        expect(steps[3].querySelector(".reorganization-route-from")).toHaveTextContent(
            "Band 2 lvl"
        );
        expect(steps[3].querySelector(".reorganization-route-to")).toHaveTextContent("Band 11 lvl");
        expect(within(steps[3]).getByText("Zbroja, gniazdo 2")).toBeVisible();
        expect(within(steps[4]).getByText("Odłóż do plecaka")).toBeVisible();
        expect(steps[4]).toHaveTextContent("Nieużyty");
        const warning = screen.getByRole("status");
        expect(warning).toHaveTextContent(/zwolnij dodatkowo 1 miejsc/);
        expect(
            warning.compareDocumentPosition(instruction) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        const space = screen.getByRole("region", { name: "Miejsce po reorganizacji" });
        expect(space).toHaveTextContent(/Hełm.*Wolne gniazda2.*Wolna pojemność8/);
        expect(screen.getByRole("group", { name: "4/12 → 1/12" })).toBeVisible();
        expect(screen.getByRole("group", { name: "8% → 9%" })).toBeVisible();
    });
    it("keeps the guarded undo action beside the instruction without duplicating it", () => {
        const onUndo = vi.fn();
        render(
            <ReorganizationReport
                report={report({ moves: [{ name: "Band", from: "Plecak", to: "Hełm" }] })}
                undo={<ReorganizationUndo available onUndo={onUndo} />}
            />
        );
        const header = screen.getByRole("heading", {
            name: "Rozmieszczenie kamieni",
        }).parentElement;
        expect(within(header).getByRole("button", { name: "Cofnij reorganizację" })).toBeVisible();
        expect(screen.getAllByRole("button", { name: "Cofnij reorganizację" })).toHaveLength(1);
        fireEvent.click(within(header).getByRole("button", { name: "Cofnij reorganizację" }));
        expect(onUndo).toHaveBeenCalledOnce();
    });

    it("labels an in-place upgrade without inventing preceding moves", () => {
        render(
            <ReorganizationReport
                report={report({
                    sequence: {
                        operations: [
                            {
                                kind: "UPGRADE",
                                name: "Band",
                                level: 2,
                                targetName: "Band",
                                targetLevel: 6,
                                to: "helmet:0",
                            },
                        ],
                    },
                })}
            />
        );
        expect(screen.getByText("Ulepsz:")).toBeVisible();
        expect(screen.queryByText("Po przełożeniu ulepsz:")).not.toBeInTheDocument();
    });
    it("does not claim an executable sequence when only the destination layout is known", () => {
        render(
            <ReorganizationReport
                report={report({
                    sequence: { unavailable: true, operations: [] },
                    moves: [{ name: "Band", from: "Plecak", to: "Hełm" }],
                    upgrades: [
                        {
                            name: "Band",
                            before: 6,
                            targetName: "Band",
                            after: 11,
                            destination: "Hełm",
                            maximizeLevel: true,
                        },
                    ],
                })}
            />
        );
        expect(screen.getByText(/Nie udało się potwierdzić kolejności wykonania/)).toBeVisible();
        expect(screen.getByRole("heading", { name: "Rozmieszczenie kamieni" })).toBeVisible();
        expect(
            screen.queryByRole("heading", { name: "Instrukcja wykonania" })
        ).not.toBeInTheDocument();
        expect(within(screen.getByRole("list")).getByText("Band", { exact: true })).toBeVisible();
        expect(screen.getByRole("group", { name: "Plecak → Hełm" })).toBeVisible();
        expect(screen.getByText("Znaleziony poziom:")).toBeVisible();
    });
    it("supports unchanged locations and the legacy single-upgrade report", () => {
        render(
            <ReorganizationReport
                report={report({
                    upgrades: undefined,
                    upgrade: {
                        name: "Band",
                        before: 2,
                        targetName: "Band",
                        after: 6,
                        destination: "Hełm",
                    },
                })}
            />
        );
        expect(screen.getByText("Kamienie pozostają w dotychczasowych gniazdach.")).toBeVisible();
        expect(screen.getByText("Po przełożeniu ulepsz:")).toBeVisible();
    });
});

describe("guarded reorganization undo control", () => {
    it("is hidden without a saved change and calls undo once when available", () => {
        const onUndo = vi.fn();
        const { rerender, container } = render(
            <ReorganizationUndo available={false} onUndo={onUndo} />
        );
        expect(container).toBeEmptyDOMElement();
        rerender(<ReorganizationUndo available onUndo={onUndo} />);
        fireEvent.click(screen.getByRole("button", { name: "Cofnij reorganizację" }));
        expect(onUndo).toHaveBeenCalledOnce();
    });
    it.each([{ disabled: true }, { warning: "Cofnięcie nadpisałoby późniejsze zmiany." }])(
        "prevents undo when %j",
        (props) => {
            const onUndo = vi.fn();
            render(<ReorganizationUndo available onUndo={onUndo} {...props} />);
            const button = screen.getByRole("button", { name: "Cofnij reorganizację" });
            expect(button).toBeDisabled();
            fireEvent.click(button);
            expect(onUndo).not.toHaveBeenCalled();
            if (props.warning) expect(screen.getByRole("status")).toHaveTextContent(props.warning);
        }
    );
});
