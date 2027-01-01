import { act, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import { MoveList } from "../../main/frontend/components/MoveList.js";
import { createSession } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";

describe("MoveList", () => {
    test.each(["ravens", "dragons"] as const)("aligns game over with the Ravens column when %s starts", (startingSide) => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({ lifecycle: "finished", selectedStartingSide: startingSide }, {
                        turns: [{ type: "gameOver", outcome: "Game ended" }]
                    })
                }
            }
        });

        const label = screen.getByText("Game Over");
        expect(label).toHaveClass("game-over-label");
        expect(label.parentElement).toHaveClass("game-over-row");
        expect(label.parentElement?.classList.contains("dragons-first")).toBe(startingSide === "dragons");
    });

    test("scrolls the move list container to the end when history changes", () => {
        const scrollIntoView = vi.fn();
        const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
        HTMLElement.prototype.scrollIntoView = scrollIntoView;

        const { container } = renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        turns: [{ type: "move", from: "a1", to: "a2" }]
                    }),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        const historyContainer = container.querySelector(".turn-history") as HTMLDivElement | null;
        expect(historyContainer).not.toBeNull();
        expect(historyContainer?.scrollTop).toBe(historyContainer?.scrollHeight ?? 0);
        expect(scrollIntoView).not.toHaveBeenCalled();

        HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    });

    test("renders an empty state before moves are made", () => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession(),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        expect(screen.getByText("Moves will appear here once play begins.")).toBeInTheDocument();
        expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    });

    test("keeps a pending move visible without captures until the response resolves", () => {
        const move = { type: "move" as const, from: "b4", to: "b1" };
        const { store } = renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({ version: 1 }, {
                        phase: "move", turns: [{ ...move, capturedSquares: [] }]
                    })
                }
            }
        });

        expect(screen.getByText("b4-b1")).toBeInTheDocument();
        act(() => {
            store.dispatch({
                type: "game/sessionUpdated",
                payload: createSession({ version: 1 }, {
                    phase: "response",
                    turns: [],
                    pendingMove: { ...move, capturedSquares: ["c5"] }
                })
            });
        });
        expect(screen.getByText("b4-b1")).toBeInTheDocument();
        expect(screen.queryByText("b4-b1xc5")).toBeNull();

        act(() => {
            store.dispatch({
                type: "game/sessionUpdated",
                payload: createSession({ version: 2 }, {
                    phase: "move",
                    turns: [{ ...move, capturedSquares: ["c5"], captureResponse: "declined" }],
                    pendingMove: null
                })
            });
        });
        expect(screen.getByText("b4-b1xc5")).toBeInTheDocument();
    });

    test("renders game over without a turn number", () => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        turns: [
                            { type: "move", from: "a1", to: "a2", capturedSquares: ["b2", "c2"] },
                            { type: "gameOver", outcome: "Dragons win" }
                        ]
                    }),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        const items = screen.getAllByRole("listitem");

        expect(items[0]).toHaveTextContent("a1-a2xb2xc2");
        expect(items).toHaveLength(1);
        expect(screen.getByText("Game Over: Dragons win")).toBeInTheDocument();
        expect(screen.getByText("Game Over: Dragons win").closest("ol")).toBeNull();
    });

    test("renders move rows in two columns with one turn number per pair", () => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        turns: [
                            { type: "move", from: "h5", to: "h7" },
                            { type: "move", from: "f5", to: "f2" },
                            { type: "move", from: "e3", to: "f3" },
                            { type: "move", from: "e4", to: "e3" },
                            { type: "move", from: "c5", to: "c3" },
                            { type: "move", from: "e6", to: "f6" }
                        ]
                    }),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        const items = screen.getAllByRole("listitem");

        expect(items).toHaveLength(3);
        expect(within(items[0]).getByText("1.")).toBeInTheDocument();
        expect(items[0]).toHaveAttribute("value", "1");
        expect(within(items[0]).getByText("h5-h7")).toBeInTheDocument();
        expect(within(items[0]).getByText("f5-f2")).toBeInTheDocument();
        expect(within(items[1]).getByText("2.")).toBeInTheDocument();
        expect(items[1]).toHaveAttribute("value", "2");
        expect(within(items[1]).getByText("e3-f3")).toBeInTheDocument();
        expect(within(items[1]).getByText("e4-e3")).toBeInTheDocument();
        expect(within(items[2]).getByText("3.")).toBeInTheDocument();
        expect(items[2]).toHaveAttribute("value", "3");
        expect(within(items[2]).getByText("c5-c3")).toBeInTheDocument();
        expect(within(items[2]).getByText("e6-f6")).toBeInTheDocument();
    });

    test("renders the final move row with a single move when history length is odd", () => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        turns: [
                            { type: "move", from: "h5", to: "h7" },
                            { type: "move", from: "f5", to: "f2" },
                            { type: "move", from: "e3", to: "f3" }
                        ]
                    }),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        const items = screen.getAllByRole("listitem");

        expect(items).toHaveLength(2);
        expect(items[1]).toHaveAttribute("value", "2");
        expect(within(items[1]).getByText("e3-f3")).toBeInTheDocument();
        expect(within(items[1]).queryByText("e4-e3")).toBeNull();
    });

    test.each([false, true])("renders a manual Free Play ending without the empty-state prompt (has moves: %s)", (hasMoves) => {
        renderWithStore(<MoveList />, {
            preloadedState: {
                game: {
                    session: createSession({ lifecycle: "finished" }, {
                        turns: [
                            ...(hasMoves ? [{ type: "move" as const, from: "a1", to: "a2" }] : []),
                            { type: "gameOver", outcome: "Game ended" }
                        ]
                    }),
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null
                },
                ui: {
                    selectedSquare: null
                }
            }
        });

        expect(screen.getByText("Game Over")).toBeInTheDocument();
        expect(screen.queryByText("Game Over: Game ended")).toBeNull();
        expect(screen.queryByText("Moves will appear here once play begins.")).toBeNull();
        expect(screen.queryAllByRole("listitem")).toHaveLength(hasMoves ? 1 : 0);
    });
});
