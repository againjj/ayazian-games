import { act, render } from "@testing-library/react";
import { describe, expect, test, vi, beforeEach } from "vitest";
import { useRef } from "react";

import { useBoardSizing } from "../../main/frontend/hooks/useBoardSizing.js";

const observeMock = vi.fn();
const disconnectMock = vi.fn();
let resizeObserverCallback: (() => void) | undefined;
class ResizeObserverMock {
    constructor(callback: () => void) { resizeObserverCallback = callback; }
    observe = observeMock;
    disconnect = disconnectMock;
}

const HookHarness = ({ isEnabled = true, showBoard = true, hasLayout = true }) => {
    const ref = useRef<HTMLDivElement | null>(null);
    useBoardSizing(ref, isEnabled);
    return <section className={hasLayout ? "game-layout" : ""} data-testid="game-area">
        <section>{showBoard ? <div ref={ref} /> : null}</section>
    </section>;
};

describe("useBoardSizing", () => {
    beforeEach(() => {
        observeMock.mockReset();
        disconnectMock.mockReset();
        resizeObserverCallback = undefined;
        vi.stubGlobal("ResizeObserver", ResizeObserverMock);
        vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false }));
    });

    test("attaches and cleans up observers when enabled", () => {
        const remove = vi.spyOn(window, "removeEventListener");
        const { rerender, unmount } = render(<HookHarness isEnabled={false} />);
        expect(observeMock).not.toHaveBeenCalled();
        rerender(<HookHarness />);
        expect(observeMock).toHaveBeenCalledTimes(1);
        unmount();
        expect(disconnectMock).toHaveBeenCalledTimes(1);
        expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    });

    test.each([{ showBoard: false }, { hasLayout: false }])("ignores missing layout or board: %j", (props) => {
        render(<HookHarness {...props} />);
        expect(observeMock).not.toHaveBeenCalled();
    });

    test.each([
        { width: 900, height: 400, phone: false, expected: "400px" },
        { width: 900, height: 800, phone: false, expected: "600px" },
        { width: 390, height: 200, phone: true, expected: "390px" },
        { width: 0, height: 0, phone: false, expected: "0px" }
    ])("fits the game area: %j", ({ width, height, phone, expected }) => {
        vi.mocked(window.matchMedia).mockReturnValue({ matches: phone } as MediaQueryList);
        const { getByTestId } = render(<HookHarness />);
        const area = getByTestId("game-area");
        Object.defineProperty(area, "clientWidth", { value: width });
        Object.defineProperty(area, "clientHeight", { value: height });
        act(() => { resizeObserverCallback?.(); });
        expect(area.style.getPropertyValue("--board-area-size")).toBe(expected);
        const setProperty = vi.spyOn(area.style, "setProperty");
        act(() => { resizeObserverCallback?.(); });
        expect(setProperty).not.toHaveBeenCalled();
    });

    test("re-expands on resize and switches to phone width", () => {
        let width = 600;
        const { getByTestId } = render(<HookHarness />);
        const area = getByTestId("game-area");
        Object.defineProperty(area, "clientWidth", { get: () => width });
        Object.defineProperty(area, "clientHeight", { value: 700 });
        act(() => { resizeObserverCallback?.(); });
        expect(area.style.getPropertyValue("--board-area-size")).toBe("400px");
        width = 900;
        act(() => { window.dispatchEvent(new Event("resize")); });
        expect(area.style.getPropertyValue("--board-area-size")).toBe("600px");
        width = 480;
        vi.mocked(window.matchMedia).mockReturnValue({ matches: true } as MediaQueryList);
        act(() => { window.dispatchEvent(new Event("resize")); });
        expect(area.style.getPropertyValue("--board-area-size")).toBe("480px");
    });
});
