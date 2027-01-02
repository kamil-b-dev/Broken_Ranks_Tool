import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";
import { EquipmentProvider } from "./EquipmentProvider";
import { writeEquipmentDraft } from "./storage/workingDraftStorage";
import { useEquipment } from "../shared/state/EquipmentContext";
import { builderCatalog } from "../test/fixtures/equipment/builderCatalog";
import { server } from "../test/server";

function DraftProbe() {
    const { loading, initialDataError, requestData } = useEquipment();
    return !loading && !initialDataError ? (
        <output data-testid="restored-item">{requestData.slots.helmet?.itemId ?? "none"}</output>
    ) : null;
}

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    writeEquipmentDraft({
        requestData: {
            slots: { helmet: { itemId: 1, itemStars: 4, drifIds: [], drifLevels: {} } },
            characterStats: {},
        },
        characterConfig: null,
        lockedSlots: [],
        lockedDrifs: {},
    });
});

afterEach(() => vi.restoreAllMocks());

it.each([
    ["desktop", "/"],
    ["mobile", "/builder"],
])(
    "retries a failed catalog on %s and restores the working draft",
    async (ui, path) => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        window.history.replaceState(null, "", `${path}?ui=${ui}`);
        let requests = 0;
        server.use(
            http.get("*/api/initial-data", () => {
                requests += 1;
                return requests === 1
                    ? HttpResponse.json({ message: "Dane chwilowo niedostępne" }, { status: 503 })
                    : HttpResponse.json(builderCatalog);
            })
        );
        const user = userEvent.setup();
        render(
            <EquipmentProvider>
                <DraftProbe />
                <App />
            </EquipmentProvider>
        );

        expect(await screen.findByRole("alert", { name: "" })).toHaveTextContent(
            "Dane chwilowo niedostępne"
        );
        expect(requests).toBe(1);
        await user.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
        await waitFor(() => expect(screen.getByTestId("restored-item")).toHaveTextContent("1"));
        expect(requests).toBe(2);
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
    15000
);
