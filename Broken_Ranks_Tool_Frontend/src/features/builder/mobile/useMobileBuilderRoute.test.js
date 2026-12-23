import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useMobileBuilderRoute } from "./useMobileBuilderRoute";

afterEach(() => window.history.replaceState(null, "", "/"));

it("retains the nested history marker when replacing a pushed mobile slot", () => {
    window.history.replaceState(null, "", "/builder");
    const { result } = renderHook(useMobileBuilderRoute);
    act(() => result.current.change({ slot: "helmet" }));
    expect(window.history.state.mobileBuilder).toBe(true);
    act(() => result.current.change({ slot: "armor" }, true));
    expect(window.history.state.mobileBuilder).toBe(true);
    expect(result.current.slot.key).toBe("armor");
});

it("does not invent a back history marker when replacing a direct link", () => {
    window.history.replaceState(null, "", "/builder?slot=helmet");
    const { result } = renderHook(useMobileBuilderRoute);
    act(() => result.current.change({ slot: "armor" }, true));
    expect(window.history.state.mobileBuilder).toBe(false);
    expect(result.current.slot.key).toBe("armor");
});
