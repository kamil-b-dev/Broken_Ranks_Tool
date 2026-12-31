import { render, screen, within } from "@testing-library/react";
import { SLOTS } from "../../shared/domain/equipment/equipmentSlots";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OptimizerLocksColumn from "./OptimizerLocksColumn";

const props = {
    active: true,
    slots: { helmet: { itemId: 7, drifIds: [9] } },
    items: [{ id: 7, name: "Hełm testowy" }],
    drifs: [{ id: 9, name: "Drif krytyczny", size: "BIDRIF" }],
    lockedSlots: [],
    lockedDrifs: {},
    onToggleSlot: vi.fn(),
    onToggleDrif: vi.fn(),
};

describe("OptimizerLocksColumn", () => {
    it("delegates slot and drif lock changes", async () => {
        const user = userEvent.setup();
        render(<OptimizerLocksColumn {...props} />);

        expect(screen.getByText("Hełm testowy")).toBeInTheDocument();
        expect(screen.getByText("Drif krytyczny (BIDRIF)")).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Zablokowane", exact: true })
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Przedmioty", exact: true })
        ).not.toBeInTheDocument();
        expect(screen.getByTitle("Zablokuj cały slot")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTitle("Zablokuj drif")).toHaveAttribute("aria-pressed", "false");
        await user.click(screen.getByTitle("Zablokuj cały slot"));
        await user.click(screen.getByTitle("Zablokuj drif"));

        expect(props.onToggleSlot).toHaveBeenCalledWith("helmet");
        expect(props.onToggleDrif).toHaveBeenCalledWith("helmet", 0);
    });

    it("omits unoccupied rows, but preserves the original socket index for an actionable lock", async () => {
        const user = userEvent.setup();
        const onToggleDrif = vi.fn();
        render(
            <OptimizerLocksColumn
                {...props}
                slots={{ helmet: { itemId: 7, drifIds: [null, 9, null] } }}
                onToggleDrif={onToggleDrif}
            />
        );
        expect(screen.queryByText("Brak przedmiotu")).not.toBeInTheDocument();
        expect(screen.queryByText("Pusty drif")).not.toBeInTheDocument();
        await user.click(screen.getByTitle("Zablokuj drif"));
        expect(onToggleDrif).toHaveBeenCalledWith("helmet", 1);
    });

    it("shows a stone-free item without a pointless expandable row, but still allows slot locking", async () => {
        const onToggleSlot = vi.fn();
        const user = userEvent.setup();
        render(
            <OptimizerLocksColumn
                {...props}
                slots={{ helmet: { itemId: 7, drifIds: [] } }}
                onToggleSlot={onToggleSlot}
            />
        );
        expect(screen.getByText("Hełm testowy")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Hełm testowy/ })).not.toBeInTheDocument();
        expect(screen.queryByText("Brak drifów")).not.toBeInTheDocument();
        await user.click(screen.getByTitle("Zablokuj cały slot"));
        expect(onToggleSlot).toHaveBeenCalledWith("helmet");
    });

    it("shows all desktop slots and their drifs without expanding cards", async () => {
        const user = userEvent.setup();
        const onToggleDrif = vi.fn();
        render(
            <OptimizerLocksColumn
                {...props}
                layout="table"
                slots={{ helmet: { itemId: 7, drifIds: [9, null, 10] } }}
                drifs={[...props.drifs, { id: 10, name: "Drugi drif", size: "ARCYDRIF" }]}
                onToggleDrif={onToggleDrif}
            />
        );

        const tables = screen.getAllByRole("table");
        expect(tables).toHaveLength(2);
        expect(tables.map((table) => within(table).getAllByRole("row").length)).toEqual([7, 7]);
        expect(tables.flatMap((table) => within(table).getAllByRole("row").slice(1))).toHaveLength(
            SLOTS.length
        );
        const helmet = screen.getByText("Hełm testowy").closest("tr");
        expect(within(helmet).getByText("Drif krytyczny")).toBeVisible();
        expect(within(helmet).getByText("Drugi drif")).toBeVisible();
        expect(within(helmet).queryByRole("button", { name: /Hełm testowy/ })).toBeNull();
        await user.click(within(helmet).getAllByTitle("Zablokuj drif", { selector: "button" })[0]);
        const secondLock = within(helmet).getAllByTitle("Zablokuj drif", { selector: "button" })[1];
        await user.click(secondLock);
        expect(onToggleDrif).toHaveBeenNthCalledWith(1, "helmet", 0);
        expect(onToggleDrif).toHaveBeenNthCalledWith(2, "helmet", 2);
    });
    it("exposes contextual table controls and respects a locked slot", () => {
        render(
            <OptimizerLocksColumn
                {...props}
                layout="table"
                lockedSlots={["helmet"]}
                lockedDrifs={{ helmet: [0] }}
            />
        );
        expect(screen.getByRole("button", { name: "Odblokuj slot: Hełm" })).toHaveAttribute(
            "aria-pressed",
            "true"
        );
        const drif = screen.getByRole("button", {
            name: "Zablokowany osobno i przez slot: Drif krytyczny, Hełm, 1",
        });
        expect(drif).toBeDisabled();
        expect(drif).toHaveAttribute("aria-pressed", "true");
        expect(drif).toHaveAttribute("data-lock-kind", "drif");
    });

    it("reports an empty build once, rather than listing every vacant slot", () => {
        render(<OptimizerLocksColumn {...props} slots={{}} />);
        expect(screen.getByText("Brak wyposażenia do zablokowania.")).toBeInTheDocument();
        expect(screen.queryByText("Brak przedmiotu")).not.toBeInTheDocument();
    });

    it("retains a saved lock even when its equipment is missing", () => {
        render(<OptimizerLocksColumn {...props} slots={{}} lockedSlots={["helmet"]} />);
        expect(screen.getByText("Brak przedmiotu")).toBeInTheDocument();
    });

    it("prevents changing a drif locked by its whole slot", () => {
        render(<OptimizerLocksColumn {...props} lockedSlots={["helmet"]} />);

        expect(screen.getByTitle("Odblokuj slot")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByTitle("Odblokuj slot")).toHaveAttribute("data-lock-kind", "slot");
        const inherited = screen.getByTitle("Zablokowany przez slot");
        expect(inherited).toHaveAttribute("data-lock-kind", "inherited");
        expect(inherited).not.toHaveAttribute("aria-pressed");
        expect(inherited).toBeDisabled();
    });
});
