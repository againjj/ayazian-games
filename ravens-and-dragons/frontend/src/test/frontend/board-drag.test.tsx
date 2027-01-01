import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Board, BoardView, type BoardViewProps } from "../../main/frontend/components/Board.js";
import { createSession } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";

class TestPointerEvent extends MouseEvent {
    pointerId: number;
    isPrimary: boolean;
    pointerType: string;
    constructor(type: string, options: PointerEventInit = {}) {
        super(type, options);
        this.pointerId = options.pointerId ?? 1;
        this.isPrimary = options.isPrimary ?? true;
        this.pointerType = options.pointerType ?? "mouse";
    }
}

const snapshot = createSession({}, {
    phase: "move", board: { a1: "dragon", c1: "raven", g7: "gold" }
}).snapshot;
const square = (name: string) => screen.getByRole("button", { name: `Square ${name}` });
const pointer = { pointerId: 1, isPrimary: true, button: 0, clientX: 10, clientY: 10 };
const move = { ...pointer, clientX: 70, clientY: 10 };

const renderBoard = (overrides: Partial<BoardViewProps> = {}) => {
    const onMovePiece = vi.fn();
    const onSelectSquare = vi.fn();
    const props: BoardViewProps = {
        snapshot, selectedSquare: null, canViewerAct: true,
        capturableSquares: [], targetableSquares: ["b1"], onMovePiece, onSelectSquare, ...overrides
    };
    const Harness = (next: BoardViewProps) => {
        const [selectedSquare, select] = useState(next.selectedSquare);
        return <BoardView {...next} selectedSquare={selectedSquare} onSelectSquare={(value) => {
            select(value);
            onSelectSquare(value);
        }} />;
    };
    const result = render(<Harness {...props} />);
    return { ...result, onMovePiece, onSelectSquare, update: (next: Partial<BoardViewProps>) =>
        result.rerender(<Harness {...props} {...next} />) };
};

const startDrag = (origin = "a1", options = {}) => {
    fireEvent.pointerDown(square(origin), { ...pointer, ...options });
    fireEvent.pointerMove(square(origin), { ...move, ...options });
};

beforeEach(() => {
    vi.stubGlobal("PointerEvent", TestPointerEvent);
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: vi.fn(() => square("b1")) });
    Object.defineProperties(HTMLElement.prototype, {
        setPointerCapture: { configurable: true, value: vi.fn() },
        hasPointerCapture: { configurable: true, value: vi.fn(() => true) },
        releasePointerCapture: { configurable: true, value: vi.fn() }
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("board drag and drop", () => {
    test("drags a Sherwood image with the piece preview and submits the destination", () => {
        const { onMovePiece } = renderBoard({ snapshot: { ...snapshot, ruleConfigurationId: "sherwood-rules" } });
        const image = screen.getByRole("img", { name: "dragon" });
        fireEvent.pointerDown(image, pointer);
        fireEvent.pointerMove(square("a1"), move);
        expect(image.parentElement).toHaveStyle({ transform: "translate(60px, 0px)" });
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).toHaveBeenCalledExactlyOnceWith("a1", "b1");
        expect(image.parentElement?.style.transform).toBe("");
    });

    test.each(["mouse", "touch", "pen"])("moves with a %s pointer and suppresses the following click", (pointerType) => {
        const { onMovePiece, onSelectSquare } = renderBoard();
        startDrag("a1", { pointerType });
        expect(onSelectSquare).toHaveBeenCalledWith("a1");
        expect(square("a1")).toHaveAttribute("data-dragging");
        expect(square("a1").querySelector(".piece")).toHaveStyle({ transform: "translate(60px, 0px)" });
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).toHaveBeenCalledExactlyOnceWith("a1", "b1");
        expect(square("a1")).not.toHaveAttribute("data-dragging");
        fireEvent.click(square("a1"), { detail: 1 });
        expect(onSelectSquare).toHaveBeenCalledTimes(1);
        fireEvent.click(square("a1"), { detail: 0 });
        expect(onSelectSquare).toHaveBeenLastCalledWith(null);
    });

    test("small pointer movements preserve click selection and the next gesture works", () => {
        const { onMovePiece, onSelectSquare } = renderBoard();
        fireEvent.pointerDown(square("a1"), pointer);
        fireEvent.pointerMove(square("a1"), { ...pointer, clientX: 12 });
        fireEvent.pointerUp(square("a1"), pointer);
        expect(onSelectSquare).not.toHaveBeenCalled();
        fireEvent.click(square("a1"), { detail: 1 });
        expect(onSelectSquare).toHaveBeenCalledWith("a1");
        expect(onMovePiece).not.toHaveBeenCalled();
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        fireEvent.pointerDown(square("a1"), pointer);
        fireEvent.pointerUp(square("a1"), pointer);
        fireEvent.click(square("a1"), { detail: 1 });
        expect(onSelectSquare).toHaveBeenLastCalledWith(null);
    });

    test.each(["a1", "b2", "c1", null, "outside-board"])("cancels a drop on %s", (destination) => {
        const { onMovePiece } = renderBoard();
        vi.mocked(document.elementFromPoint).mockReturnValue(destination === "outside-board"
            ? document.body : destination ? square(destination) : null);
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
        expect(square("a1")).not.toHaveAttribute("data-dragging");
    });

    test.each(["pointerCancel", "lostPointerCapture"] as const)("cancels on %s", (event) => {
        const { onMovePiece } = renderBoard();
        startDrag();
        fireEvent[event](square("a1"), pointer);
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
        expect(square("a1")).not.toHaveAttribute("data-dragging");
    });

    test.each([
        { snapshot: null }, { canViewerAct: false }, { snapshot: { ...snapshot, phase: "none" as const } },
        { snapshot: { ...snapshot, phase: "capture" as const } }, { onCycleSetupSquare: vi.fn() },
        { lockedMoveSquare: "g7" }, { responseCaptureSquares: ["a1"] },
        { responseCaptureSquares: ["c1"], selectedSquare: "c1" }
    ])("does not drag blocked pieces: %j", (overrides) => {
        const { onMovePiece, onSelectSquare } = renderBoard(overrides);
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        expect(onSelectSquare).not.toHaveBeenCalled();
        expect(onMovePiece).not.toHaveBeenCalled();
    });

    test.each(["b1", "c1"])("does not drag empty or opposing square %s", (origin) => {
        const { onSelectSquare } = renderBoard();
        startDrag(origin);
        expect(onSelectSquare).not.toHaveBeenCalled();
    });

    test("ignores secondary buttons, nonprimary pointers, and unrelated pointer events", () => {
        const { onMovePiece, onSelectSquare } = renderBoard();
        startDrag("a1", { button: 2 });
        startDrag("a1", { isPrimary: false });
        expect(onSelectSquare).not.toHaveBeenCalled();
        fireEvent.pointerMove(square("a1"), move);
        fireEvent.pointerUp(square("a1"), move);
        fireEvent.pointerCancel(square("a1"), pointer);
        fireEvent.pointerDown(square("a1"), pointer);
        fireEvent.pointerDown(square("g7"), { ...pointer, pointerId: 2 });
        fireEvent.pointerMove(square("a1"), { ...move, pointerId: 2 });
        fireEvent.pointerUp(square("a1"), { ...move, pointerId: 2 });
        fireEvent.pointerCancel(square("a1"), { ...pointer, pointerId: 2 });
        expect(onSelectSquare).not.toHaveBeenCalled();
        fireEvent.pointerMove(square("a1"), move);
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).toHaveBeenCalledExactlyOnceWith("a1", "b1");
    });

    test.each([{ snapshot: { ...snapshot } }, { canViewerAct: false }])("cancels when the game changes: %j", (change) => {
        const { update, onMovePiece } = renderBoard();
        startDrag();
        update(change);
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
        expect(square("a1")).not.toHaveAttribute("data-dragging");
    });

    test("supports response moves and ignores capture targets when dropping", () => {
        const { onMovePiece, update } = renderBoard({ snapshot: { ...snapshot, phase: "response" } });
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).toHaveBeenCalledExactlyOnceWith("a1", "b1");
        onMovePiece.mockClear();
        update({ canMarkCapture: true, capturableSquares: ["c1"], targetableSquares: ["c1"] });
        vi.mocked(document.elementFromPoint).mockReturnValue(square("c1"));
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
    });

    test("rechecks origin restrictions at drop time", () => {
        const { onMovePiece, update } = renderBoard();
        startDrag();
        update({ lockedMoveSquare: "g7" });
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
    });

    test("rejects drops on another board", () => {
        const { onMovePiece } = renderBoard();
        const otherBoard = document.createElement("div");
        otherBoard.className = "board";
        const target = document.createElement("button");
        target.dataset.square = "b1";
        otherBoard.append(target);
        vi.mocked(document.elementFromPoint).mockReturnValue(target);
        startDrag();
        fireEvent.pointerUp(square("a1"), move);
        expect(onMovePiece).not.toHaveBeenCalled();
    });

    test("releases pointer capture when unmounted during a drag", () => {
        const { unmount } = renderBoard();
        startDrag();
        unmount();
        expect(HTMLElement.prototype.releasePointerCapture).toHaveBeenCalledWith(1);
    });

    test("cancellation also works after the browser has released capture", () => {
        vi.mocked(HTMLElement.prototype.hasPointerCapture).mockReturnValue(false);
        renderBoard();
        startDrag();
        fireEvent.pointerCancel(square("a1"), pointer);
        expect(square("a1")).not.toHaveAttribute("data-dragging");
        expect(HTMLElement.prototype.releasePointerCapture).not.toHaveBeenCalled();
    });

    test("dragging stages, adjusts, and returns a provisional move through Redux", () => {
        const { store } = renderWithStore(<Board />, { preloadedState: {
            game: { session: createSession({ lifecycle: "active" }, snapshot), viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                isSubmitting: false, loadState: "ready", connectionState: "open", feedbackMessage: null }
        } });
        startDrag();
        expect(square("b1")).toHaveClass("targetable");
        fireEvent.pointerUp(square("a1"), move);
        expect(store.getState().ui.provisionalTurn).toEqual({ origin: "a1", destination: "b1", capturedSquares: [] });
        vi.mocked(document.elementFromPoint).mockReturnValue(square("b2"));
        startDrag("b1");
        fireEvent.pointerUp(square("b1"), move);
        expect(store.getState().ui.provisionalTurn?.destination).toBe("b2");
        vi.mocked(document.elementFromPoint).mockReturnValue(square("a1"));
        startDrag("b2");
        fireEvent.pointerUp(square("b2"), move);
        expect(store.getState().ui.provisionalTurn).toBeNull();
    });
});
