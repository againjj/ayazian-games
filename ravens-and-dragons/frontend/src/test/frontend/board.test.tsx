
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { Board } from "../../main/frontend/components/Board.js";
import { createAuthSession } from "./fixtures.js";
import { createSession } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";

describe("Board", () => {
    test.each(["move", "response"] as const)(
        "a risky move response in phase %s can mark and unmark multiple exposed pieces", async (phase) => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, { preloadedState: {
            game: {
                session: createSession(
                    { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
                    { phase, activeSide: "ravens", ruleConfigurationId: "sherwood-rules",
                        pendingMove: phase === "response" ? { type: "move", from: "d4", to: "e4", capturedSquares: [] } : null,
                        board: { d3: "dragon", d2: "raven", e4: "gold", e3: "raven", e5: "raven", f4: "raven" },
                        turns: [{ type: "move", from: "d4", to: "e4", capturedSquares: [] }] }
                ), viewerRole: "ravens",
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            }
        } });
        const dragon = screen.getByRole("button", { name: "Square d3" });
        const gold = screen.getByRole("button", { name: "Square e4" });
        await user.click(dragon);
        await user.click(gold);
        expect(dragon).toHaveClass("capture-marked");
        expect(gold).toHaveClass("capture-marked");
        await user.click(dragon);
        expect(dragon).not.toHaveClass("capture-marked");
        expect(gold).toHaveClass("capture-marked");
        await user.click(gold);
        expect(store.getState().ui.selectedSquare).toBeNull();
        expect(gold).not.toHaveClass("capture-marked");
    });

    test("response capture selection uses the usual red X without revealing pending marks", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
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

        const movedPiece = screen.getByRole("button", { name: "Square b1" });
        expect(movedPiece).not.toHaveClass("capture-target");
        expect(screen.getByRole("button", { name: "Square c5" })).not.toHaveClass("capture-marked");
        await user.click(movedPiece);
        expect(movedPiece).toHaveClass("capture-marked");
        expect(store.getState().ui.selectedSquare).toBe("b1");
        await user.click(movedPiece);
        expect(movedPiece).not.toHaveClass("capture-marked");
    });

    test.each([
        {
            name: "masked opponent view",
            responseSnapshot: {
                phase: "move" as const,
                pendingMove: null,
                turns: [{ type: "move" as const, from: "b4", to: "b1", capturedSquares: [] }]
            }
        },
        {
            name: "private both-seat view",
            responseSnapshot: {
                phase: "response" as const,
                pendingMove: { type: "move" as const, from: "b4", to: "b1", capturedSquares: [] },
                turns: []
            }
        }
    ])("response capture and provisional move choices stay exclusive in the $name", async ({ responseSnapshot }) => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession(
                        { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
                        {
                            activeSide: "dragons",
                            ruleConfigurationId: "sherwood-rules",
                            board: { b1: "raven", c1: "dragon", g7: "gold" },
                            ...responseSnapshot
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

        await user.click(screen.getByRole("button", { name: "Square b1" }));
        expect(store.getState().ui.selectedSquare).toBe("b1");
        expect(screen.getByRole("button", { name: "Square c1" })).not.toHaveClass("is-clickable");
        await user.click(screen.getByRole("button", { name: "Square c1" }));
        expect(store.getState().ui.selectedSquare).toBe("b1");
        expect(store.getState().ui.provisionalTurn).toBeNull();

        await user.click(screen.getByRole("button", { name: "Square b1" }));
        expect(store.getState().ui.selectedSquare).toBeNull();
        await user.click(screen.getByRole("button", { name: "Square g7" }));
        await user.click(screen.getByRole("button", { name: "Square g6" }));
        expect(store.getState().ui.provisionalTurn).toEqual({ origin: "g7", destination: "g6", capturedSquares: [] });
        expect(screen.getByRole("button", { name: "Square b1" })).not.toHaveClass("is-clickable");
        await user.click(screen.getByRole("button", { name: "Square b1" }));
        expect(store.getState().ui.provisionalTurn).toEqual({ origin: "g7", destination: "g6", capturedSquares: [] });
        expect(store.getState().ui.selectedSquare).toBeNull();
        expect(screen.getByRole("button", { name: "Square b1" })).not.toHaveClass("capture-marked");
    });
    test("shows 7x7 row and column labels while square names stay letter-number", () => {
        renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        phase: "none",
                        board: {
                            a1: "dragon",
                            d4: "gold"
                        }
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

        const rowLabels = Array.from(document.querySelectorAll("#row-labels-left span")).map((element) => element.textContent);
        const columnLabels = Array.from(document.querySelectorAll("#column-labels-bottom span")).map((element) => element.textContent);

        expect(rowLabels).toEqual(["7", "6", "5", "4", "3", "2", "1"]);
        expect(columnLabels).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
        expect(screen.getByRole("button", { name: "Square a1" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Square d4" })).toBeInTheDocument();
    });

    test("renders row and column labels from the shared board size", () => {
        renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        boardSize: 9,
                        specialSquare: "e5",
                        phase: "none",
                        board: {
                            a1: "dragon",
                            e5: "gold"
                        }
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

        const rowLabels = Array.from(document.querySelectorAll("#row-labels-left span")).map((element) => element.textContent);
        const columnLabels = Array.from(document.querySelectorAll("#column-labels-bottom span")).map((element) => element.textContent);

        expect(rowLabels).toEqual(["9", "8", "7", "6", "5", "4", "3", "2", "1"]);
        expect(columnLabels).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i"]);
        expect(screen.getByRole("button", { name: "Square e5" })).toBeInTheDocument();
    });

    test("marks the center and corner squares with the special styling class", () => {
        renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        boardSize: 9,
                        specialSquare: "e5",
                        phase: "none"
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

        expect(screen.getByRole("button", { name: "Square a1" })).toHaveClass("special-square");
        expect(screen.getByRole("button", { name: "Square a9" })).toHaveClass("special-square");
        expect(screen.getByRole("button", { name: "Square i1" })).toHaveClass("special-square");
        expect(screen.getByRole("button", { name: "Square i9" })).toHaveClass("special-square");
        expect(screen.getByRole("button", { name: "Square e5" })).toHaveClass("special-square");
        expect(screen.getByRole("button", { name: "Square e4" })).not.toHaveClass("special-square");
    });

    test("does not select pieces when no game is in progress", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        phase: "none",
                        board: {
                            a1: "dragon"
                        }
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

        const inactiveSquare = screen.getByRole("button", { name: "Square a1" });

        expect(inactiveSquare).toHaveClass("is-inactive");
        await user.click(inactiveSquare);

        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    test("selects and deselects an owned piece during move phase", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                auth: {
                    session: createAuthSession()
                },
                game: {
                    session: createSession({}, {
                        phase: "move",
                        board: {
                            a1: "dragon",
                            d4: "gold",
                            b2: "raven"
                        }
                    }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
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

        const a1Square = screen.getByRole("button", { name: "Square a1" });

        await user.click(a1Square);
        expect(store.getState().ui.selectedSquare).toBe("a1");
        expect(a1Square).toHaveClass("selected");

        await user.click(a1Square);
        expect(store.getState().ui.selectedSquare).toBeNull();
        expect(a1Square).not.toHaveClass("selected");
    });

    test("does not select an opposing piece during move phase", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                game: {
                    session: createSession({}, {
                        phase: "move",
                        activeSide: "dragons",
                        board: {
                            a1: "dragon",
                            b2: "raven",
                            d4: "gold"
                        }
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

        await user.click(screen.getByRole("button", { name: "Square b2" }));

        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    test("does not ring capturable pieces during capture phase", () => {
        renderWithStore(<Board />, {
            preloadedState: {
                auth: {
                    session: createAuthSession()
                },
                game: {
                    session: createSession({}, {
                        phase: "capture",
                        activeSide: "dragons",
                        board: {
                            a1: "dragon",
                            b2: "raven",
                            d4: "gold"
                        }
                    }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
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

        expect(screen.getByRole("button", { name: "Square b2" })).not.toHaveClass("capture-target");
        expect(screen.getByRole("button", { name: "Square b2" })).toHaveClass("is-clickable");
        expect(screen.getByRole("button", { name: "Square a1" })).not.toHaveClass("capture-target");
    });

    test("only shows pointer affordance for actionable squares", () => {
        renderWithStore(<Board />, {
            preloadedState: {
                auth: {
                    session: createAuthSession()
                },
                game: {
                    session: createSession({}, {
                        phase: "move",
                        activeSide: "dragons",
                        board: {
                            a1: "dragon",
                            b2: "raven"
                        }
                    }),
                    viewerRole: "dragons",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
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

        expect(screen.getByRole("button", { name: "Square a1" })).toHaveClass("is-clickable");
        expect(screen.getByRole("button", { name: "Square b2" })).not.toHaveClass("is-clickable");
        expect(screen.getByRole("button", { name: "Square c3" })).not.toHaveClass("is-clickable");
    });

    test("does not show move affordances to the wrong-side player", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                auth: {
                    session: createAuthSession({ user: { id: "player-ravens", displayName: "Raven Player", authType: "local" } })
                },
                game: {
                    session: createSession({}, {
                        phase: "move",
                        activeSide: "dragons",
                        board: {
                            a1: "dragon",
                            b2: "raven"
                        }
                    }),
                    viewerRole: "ravens",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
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

        const dragonsSquare = screen.getByRole("button", { name: "Square a1" });
        const ravensSquare = screen.getByRole("button", { name: "Square b2" });

        expect(dragonsSquare).not.toHaveClass("is-clickable");
        expect(ravensSquare).not.toHaveClass("is-clickable");

        await user.click(dragonsSquare);
        await user.click(ravensSquare);

        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    test("does not show capture affordances to spectators", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                auth: {
                    session: createAuthSession({ user: { id: "spectator", displayName: "Spectator", authType: "local" } })
                },
                game: {
                    session: createSession({}, {
                        phase: "capture",
                        activeSide: "dragons",
                        board: {
                            a1: "dragon",
                            b2: "raven"
                        }
                    }),
                    viewerRole: "spectator",
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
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

        const captureTarget = screen.getByRole("button", { name: "Square b2" });

        expect(captureTarget).not.toHaveClass("capture-target");
        expect(captureTarget).not.toHaveClass("is-clickable");

        await user.click(captureTarget);

        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    test("always keeps Free Play moves provisional, supports retargeting, toggles capture, and cancels", async () => {
        const user = userEvent.setup();
        const { store } = renderWithStore(<Board />, {
            preloadedState: {
                auth: { session: createAuthSession() },
                game: {
                    session: createSession(
                        { explicitCaptures: false, lifecycle: "active" },
                        {
                            phase: "move",
                            activeSide: "dragons",
                            board: { a1: "dragon", b2: "raven", b3: "raven", c1: "dragon", d4: "gold" }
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

        await user.click(screen.getByRole("button", { name: "Square a1" }));
        await user.click(screen.getByRole("button", { name: "Square a2" }));

        expect(store.getState().game.session?.snapshot.board.a1).toBe("dragon");
        expect(store.getState().ui.provisionalTurn).toEqual({
            origin: "a1",
            destination: "a2",
            capturedSquares: []
        });
        expect(store.getState().ui.selectedSquare).toBeNull();
        expect(screen.getByRole("button", { name: "Square a1" })).not.toHaveTextContent("D");
        expect(screen.getByRole("button", { name: "Square a2" })).toHaveTextContent("D");
        expect(screen.getByRole("button", { name: "Square b2" })).not.toHaveClass("capture-target");

        await user.click(screen.getByRole("button", { name: "Square c1" }));
        expect(store.getState().ui.selectedSquare).toBeNull();

        await user.click(screen.getByRole("button", { name: "Square b2" }));
        expect(store.getState().ui.provisionalTurn?.capturedSquares).toEqual(["b2"]);
        expect(screen.getByRole("button", { name: "Square b2" })).toHaveClass("capture-marked");
        expect(screen.getByRole("button", { name: "Square b2" })).not.toHaveClass("capture-target");

        await user.click(screen.getByRole("button", { name: "Square b3" }));
        expect(store.getState().ui.provisionalTurn?.capturedSquares).toEqual(["b2", "b3"]);
        expect(screen.getByRole("button", { name: "Square b3" })).toHaveClass("capture-marked");

        await user.click(screen.getByRole("button", { name: "Square b2" }));
        expect(store.getState().ui.provisionalTurn?.capturedSquares).toEqual(["b3"]);

        await user.click(screen.getByRole("button", { name: "Square a2" }));
        expect(store.getState().ui.selectedSquare).toBe("a2");
        await user.click(screen.getByRole("button", { name: "Square c3" }));
        expect(store.getState().ui.provisionalTurn?.destination).toBe("c3");
        expect(store.getState().ui.selectedSquare).toBeNull();

        await user.click(screen.getByRole("button", { name: "Square c3" }));
        await user.click(screen.getByRole("button", { name: "Square a1" }));
        expect(store.getState().ui.provisionalTurn).toBeNull();
        expect(store.getState().ui.selectedSquare).toBeNull();
        expect(screen.getByRole("button", { name: "Square a1" })).toHaveTextContent("D");
    });
});
