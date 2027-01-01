import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { GameScreen } from "../../main/frontend/components/GameScreen.js";
import * as gameClient from "../../main/frontend/game-client.js";
import { createSession } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";

vi.mock("../../main/frontend/hooks/useBoardSizing.js", () => ({
    useBoardSizing: vi.fn()
}));

vi.mock("../../main/frontend/components/Board.js", () => ({
    Board: () => <div>Board</div>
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
    test("ends Free Play through the manual end button and clears the local draft", async () => {
        const session = createSession({ lifecycle: "active" }, { phase: "move" });
        const finished = createSession({ lifecycle: "finished", version: 2 }, { phase: "none" });
        const request = vi.spyOn(gameClient, "sendGameCommandRequest").mockResolvedValue({ game: finished });
        try {
            const { store } = renderWithStore(<GameScreen />, {
                preloadedState: {
                    game: { session, viewerRole: "dragons" },
                    ui: { selectedSquare: "a1", provisionalTurn: { origin: "a1", destination: "a2", capturedSquares: [] } }
                }
            });
            await userEvent.setup().click(screen.getByRole("button", { name: "End Game" }));
            await waitFor(() => expect(store.getState().game.session?.lifecycle).toBe("finished"));
            expect(request).toHaveBeenCalledExactlyOnceWith(session, { type: "end-game" });
            expect(store.getState().ui.selectedSquare).toBeNull();
            expect(store.getState().ui.provisionalTurn).toBeNull();
            expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
        } finally {
            request.mockRestore();
        }
    });

    test("places the board before game information, controls, player headers, history, and rules", () => {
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

        expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
        expect((container.querySelector(".game-layout") as HTMLElement).style.getPropertyValue("--board-dimension"))
            .toBe("7");
        const info = screen.getByRole("region", { name: "Game information" });
        const board = screen.getByText("Board");
        const status = screen.getByText("Dragon Player to move.");
        const endTurn = screen.getByRole("button", { name: "End Turn" });
        const undo = screen.getByRole("button", { name: "Undo" });
        const seats = screen.getByTestId("seat-panel");
        const history = screen.getByTestId("move-list");
        const rules = screen.getByTestId("rules-panel");
        expect(within(info).queryByRole("heading")).toBeNull();
        expect(info).not.toHaveTextContent("game-909");
        const toolbar = container.querySelector(".turn-toolbar");
        for (const element of [status, endTurn, undo]) expect(toolbar).toContainElement(element);
        expect(status.parentElement).toBe(toolbar);
        expect(endTurn.parentElement).toBe(undo.parentElement);
        for (const element of [status, endTurn, undo, seats, history]) expect(info).toContainElement(element);
        const ordered = [board, info, status, endTurn, undo, seats, history, rules];
        for (let index = 0; index < ordered.length - 1; index++) {
            expect(ordered[index].compareDocumentPosition(ordered[index + 1])
                & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
        expect(container.querySelector(".game-layout")).toContainElement(rules);
        expect(info).not.toContainElement(rules);
        expect(screen.queryByRole("heading", { name: "Move List" })).toBeNull();
        expect(screen.getByRole("button", { name: "End Game" })).toBeEnabled();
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

        const status = screen.getByText("Dragon Player to move.");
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

    test("keeps End Turn disabled for an immediate Sherwood game", () => {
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

        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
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
        act(() => { store.dispatch({ type: "ui/responseCaptureToggled", payload: "b1" }); });
        expect(screen.getByRole("button", { name: "Capture", exact: true })).toBeEnabled();
        expect(screen.queryByRole("button", { name: "End Turn" })).not.toBeInTheDocument();
        act(() => { store.dispatch({ type: "ui/responseCaptureToggled", payload: "b1" }); });
        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
        expect(screen.queryByRole("button", { name: "Capture", exact: true })).not.toBeInTheDocument();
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
        expect(screen.getByText("Dragon Player to move.")).toBeInTheDocument();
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
        expect(screen.getByText(`You declined the capture response. Your move was undone because your opponent ${phrase}. It's still your turn.`)).toBeInTheDocument();
        await user.click(document.querySelector(".modal-backdrop")!);
        expect(screen.getByRole("dialog", { name: "Capture declined" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "OK" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(store.getState().game.session?.snapshot.activeSide).toBe("dragons");
        expect(screen.getByText("Dragon Player to move.")).toBeInTheDocument();
    });
});
