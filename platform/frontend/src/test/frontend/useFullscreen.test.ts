import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFullscreen } from "../../main/frontend/hooks/useFullscreen";

const originalFullscreenEnabled = Object.getOwnPropertyDescriptor(document, "fullscreenEnabled");
const originalFullscreenElement = Object.getOwnPropertyDescriptor(document, "fullscreenElement");

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    for (const [key, descriptor] of [
        ["fullscreenEnabled", originalFullscreenEnabled],
        ["fullscreenElement", originalFullscreenElement]
    ] as const) {
        if (descriptor) {
            Object.defineProperty(document, key, descriptor);
        } else {
            Reflect.deleteProperty(document, key);
        }
    }
});

describe("fullscreen support", () => {
    it.each([true, false, undefined])("reports browser capability %s", (enabled) => {
        Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: enabled });
        const { result } = renderHook(() => useFullscreen({ current: document.documentElement }));
        expect(result.current.isSupported).toBe(enabled === true);
    });

    it("updates fullscreen state after a browser fullscreen change", () => {
        Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
        const { result } = renderHook(() => useFullscreen({ current: document.documentElement }));
        expect(result.current.isFullscreen).toBe(false);
        act(() => {
            Object.defineProperty(document, "fullscreenElement", { configurable: true, value: document.documentElement });
            document.dispatchEvent(new Event("fullscreenchange"));
        });
        expect(result.current.isFullscreen).toBe(true);
        act(() => {
            Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
            document.dispatchEvent(new Event("fullscreenchange"));
        });
        expect(result.current.isFullscreen).toBe(false);
    });
});
