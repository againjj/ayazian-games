import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { GameScreen } from "../../main/frontend/components/GameScreen.js";
import { createSession } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";

vi.mock("../../main/frontend/hooks/useBoardSizing.js", () => ({
    useBoardSizing: vi.fn()
}));

vi.mock("../../main/frontend/components/Board.js", () => ({
    Board: () => <div>Board</div>
}));

vi.mock("../../main/frontend/components/ControlsPanel.js", () => ({
    ControlsPanel: () => <div data-testid="controls-panel">Controls</div>
}));

vi.mock("../../main/frontend/components/MoveList.js", () => ({
    MoveList: () => <div data-testid="move-list">Move list</div>
}));

vi.mock("../../main/frontend/components/SeatPanel.js", () => ({
    SeatPanel: () => <div data-testid="seat-panel">Seat summary</div>
}));

vi.mock("../../main/frontend/components/RulesPanel.js", () => ({
    RulesPanel: () => <div data-testid="rules-panel">Rules</div>
}));

describe("GameScreen", () => {
    test("places the seat summary in the header and the controls above the move history", () => {
        const { container } = renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    view: "game",
                    currentGameId: "game-909",
                    session: createSession(
                        {
                            id: "game-909",
                            lifecycle: "active",
                            canUndo: true,
                            undoOwnerSide: "dragons"
                        },
                        {
                            phase: "move",
                            activeSide: "dragons"
                        }
                    ),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        const headerPanel = container.querySelector(".game-header-panel");
        const turnsPanel = container.querySelector(".turns-panel");
        const turnsPanelHeader = container.querySelector(".turns-panel-header");
        const gameLayout = container.querySelector(".game-layout");
        const seatPanel = screen.getByTestId("seat-panel");
        const statusLine = screen.getByText("Dragons to move.");

        expect(headerPanel).not.toBeNull();
        expect(turnsPanel).not.toBeNull();
        expect(turnsPanelHeader).not.toBeNull();
        expect(gameLayout).not.toBeNull();

        expect(headerPanel).toContainElement(seatPanel);
        expect(headerPanel).toContainElement(statusLine);
        expect(seatPanel.compareDocumentPosition(statusLine) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(turnsPanel).toContainElement(screen.getByRole("heading", { name: "Move List" }));
        expect(turnsPanelHeader).toContainElement(screen.getByTestId("controls-panel"));
        expect(turnsPanel).toContainElement(screen.getByTestId("move-list"));
        expect(gameLayout).toContainElement(screen.getByTestId("rules-panel"));
        expect(turnsPanel).not.toContainElement(screen.getByTestId("rules-panel"));
        expect(screen.queryByRole("heading", { name: "Seats" })).toBeNull();
    });

    test("shows game feedback in a popup that can be dismissed", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    view: "game",
                    currentGameId: "game-909",
                    session: createSession({ id: "game-909" }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: "The server is down. Please wait and try again later."
                }
            }
        });

        const dialog = screen.getByRole("dialog", { name: "Action Error" });
        expect(dialog).toBeInTheDocument();
        expect(within(dialog).getByText("The server is down. Please wait and try again later.")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "OK" }));
        expect(store.getState().game.feedbackMessage).toBeNull();
    });

    test("shows End Turn after the status and enables it only for a provisional explicit turn", () => {
        const { store } = renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession({ explicitCaptures: true, lifecycle: "active" }, { phase: "move" }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        const status = screen.getByText("Dragons to move.");
        const endTurn = screen.getByRole("button", { name: "End Turn" });
        expect(status.compareDocumentPosition(endTurn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(endTurn).toBeDisabled();

        act(() => {
            store.dispatch({ type: "ui/provisionalMoveSet", payload: { origin: "a1", destination: "a2" } });
        });
        expect(endTurn).toBeEnabled();
    });

    test("shows End Turn for Free Play even when explicit captures are disabled", () => {
        renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession({ explicitCaptures: false, lifecycle: "active" }, { phase: "move" }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
    });

    test("does not show End Turn for an immediate Sherwood game", () => {
        renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession(
                        {
                            explicitCaptures: false,
                            lifecycle: "active",
                            selectedRuleConfigurationId: "sherwood-rules"
                        },
                        { phase: "move", ruleConfigurationId: "sherwood-rules" }
                    ),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        expect(screen.queryByRole("button", { name: "End Turn" })).toBeNull();
    });

    test.each([
        { marked: ["c5"], title: "Capture pending", message: "Your capture is waiting for the opponent's response." },
        { marked: ["c5", "d5"], title: "Captures pending", message: "Your captures are waiting for the opponent's response." }
    ])("pending response popup uses the right plural for $marked and waits for OK", async ({ marked, title, message }) => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession(
                        { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
                        {
                            phase: "response",
                            activeSide: "dragons",
                            ruleConfigurationId: "sherwood-rules",
                            board: { b1: "raven", c1: "dragon", c5: "dragon", g7: "gold" },
                            pendingMove: { type: "move", from: "b4", to: "b1", capturedSquares: marked }
                        }
                    ),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
        expect(screen.getByText(message)).toBeInTheDocument();
        await user.click(document.querySelector(".modal-backdrop")!);
        expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "OK" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
        act(() => { store.dispatch({ type: "ui/selectedSquareSet", payload: "b1" }); });
        expect(screen.getByRole("button", { name: "End Turn" })).toBeEnabled();
    });

    test("opponent sees a normal turn without pending capture UI", () => {
        renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession(
                        { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
                        {
                            phase: "move", activeSide: "dragons", ruleConfigurationId: "sherwood-rules",
                            board: { b1: "raven", c1: "dragon", c5: "dragon", g7: "gold" },
                            pendingMove: null,
                            turns: [{ type: "move", from: "b4", to: "b1", capturedSquares: [] }]
                        }
                    ),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false, loadState: "ready", connectionState: "open", feedbackMessage: null
                }
            }
        });

        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getByText("Dragons to move.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
    });

    test.each([
        { marked: ["c5"], phrase: "marked a capture" },
        { marked: ["c5", "d5"], phrase: "marked captures" }
    ])("declining $marked shows the right plural while the responder keeps the turn", async ({ marked, phrase }) => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<GameScreen />, {
            preloadedState: {
                game: {
                    session: createSession(
                        { version: 3, explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
                        {
                            phase: "move",
                            activeSide: "dragons",
                            ruleConfigurationId: "sherwood-rules",
                            turns: [{
                                type: "move", from: "b4", to: "b1", capturedSquares: marked,
                                captureResponse: "declined"
                            }]
                        }
                    ),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                }
            }
        });

        expect(screen.queryByRole("dialog")).toBeNull();
        act(() => { store.dispatch({ type: "ui/declineShown", payload: 3 }); });
        expect(screen.getByRole("dialog", { name: "Capture declined" })).toBeInTheDocument();
        expect(screen.getByText(`You declined to capture your opponent's piece. Your move was undone because your opponent ${phrase}. It's still your turn.`)).toBeInTheDocument();
        await user.click(document.querySelector(".modal-backdrop")!);
        expect(screen.getByRole("dialog", { name: "Capture declined" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "OK" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(store.getState().game.session?.snapshot.activeSide).toBe("dragons");
        expect(screen.getByText("Dragons to move.")).toBeInTheDocument();
    });
});
