import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { BoardView } from "../../main/frontend/components/Board.js";
import { createSession } from "./fixtures.js";

describe("board appearance", () => {
    test.each([
        { ruleConfigurationId: "sherwood-rules", boardSize: 7, themed: true },
        { ruleConfigurationId: "sherwood-rules", boardSize: 9, themed: false },
        { ruleConfigurationId: "sherwood-x-9", boardSize: 9, themed: false },
        { ruleConfigurationId: "free-play", boardSize: 7, themed: false },
        { ruleConfigurationId: "unknown", boardSize: 7, themed: false }
    ])("$ruleConfigurationId on a $boardSize board uses artwork: $themed", (configuration) => {
        const snapshot = createSession({}, {
            ...configuration,
            board: { a1: "raven", b1: "dragon", c1: "gold" }
        }).snapshot;
        const { container } = render(<BoardView snapshot={snapshot} selectedSquare={null}
            canViewerAct={false} capturableSquares={[]} targetableSquares={[]} />);

        expect(container.querySelector(".board-area")).toHaveAttribute(
            "data-board-appearance", configuration.themed ? "standard" : "classic"
        );
        const board = screen.getByLabelText(`${configuration.boardSize} by ${configuration.boardSize} game board`);
        expect(board.style.backgroundImage).toEqual(configuration.themed
            ? expect.stringContaining("board.webp") : "");
        expect(screen.getAllByRole("button")).toHaveLength(configuration.boardSize ** 2);
        for (const [square, piece, glyph] of [["a1", "raven", "R"], ["b1", "dragon", "D"], ["c1", "gold", "G"]]) {
            const button = screen.getByRole("button", { name: `Square ${square}` });
            if (configuration.themed) {
                const image = within(button).getByRole("img", { name: piece });
                expect(image.getAttribute("src")).toContain(`${piece}.webp`);
                expect(image).toHaveAttribute("draggable", "false");
            } else {
                expect(within(button).queryByRole("img")).toBeNull();
                expect(button).toHaveTextContent(glyph);
            }
        }
        expect(container.querySelectorAll(".piece")).toHaveLength(3);
    });

    test("an unloaded board retains the classic appearance", () => {
        const { container } = render(<BoardView snapshot={null} selectedSquare={null}
            canViewerAct={false} capturableSquares={[]} targetableSquares={[]} />);
        expect(container.querySelector(".board-area")).toHaveAttribute("data-board-appearance", "classic");
        expect(container.querySelectorAll(".piece")).toHaveLength(0);
    });
});
