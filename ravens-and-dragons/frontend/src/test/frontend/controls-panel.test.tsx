import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import { ControlsPanel } from "../../main/frontend/components/ControlsPanel.js";
import { createAuthSession, createSession } from "./fixtures.js";
import { uiActions } from "../../main/frontend/features/ui/uiSlice.js";
import { renderWithStore } from "./test-utils.js";

const renderPanel = (
    session = createSession(),
    gameOverrides: Record<string, unknown> = {},
    authOverrides: Record<string, unknown> = {}
) =>
    renderWithStore(
        <ControlsPanel
            onCompleteTurn={vi.fn()}
            onUndo={vi.fn()}
            onEndGame={vi.fn()}
        />,
        {
            preloadedState: {
                auth: {
                    session: {
                        ...createAuthSession(),
                        ...authOverrides
                    }
                },
                game: {
                    session,
                    viewerRole: session.snapshot.activeSide,
                    dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                    ravensPlayer: { id: "player-ravens", displayName: "Raven Player" },
                    isSubmitting: false,
                    loadState: "ready",
                    connectionState: "open",
                    feedbackMessage: null,
                    ...gameOverrides
                },
                ui: {
                    selectedSquare: null
                }
            }
        }
    );

describe("ControlsPanel", () => {
    test.each([
        ["active player", "dragons", false, true],
        ["other player", "ravens", false, false],
        ["spectator", "spectator", false, false],
        ["submitting", "dragons", true, false]
    ])("gates manual ending for %s", (_label, viewerRole, isSubmitting, enabled) => {
        renderPanel(createSession({ lifecycle: "active" }, { phase: "move" }), { viewerRole, isSubmitting });
        const button = screen.getByRole("button", { name: "End Game" });
        if (enabled) expect(button).toBeEnabled();
        else expect(button).toBeDisabled();
    });

    test("hides manual ending without a loaded game", () => {
        renderPanel(createSession(), { session: null });
        expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
    });

    test("hides manual ending without rule metadata", () => {
        renderPanel(createSession({ lifecycle: "active", availableRuleConfigurations: [] }, { phase: "move" }));
        expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
    });

    test.each(["move", "capture response"])("enables undo for a local pending %s", (draft) => {
        const { store } = renderPanel(createSession({}, { phase: "move" }));
        expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

        act(() => {
            if (draft === "move") {
                store.dispatch(uiActions.provisionalMoveSet({ origin: "a1", destination: "a2" }));
            } else {
                store.dispatch(uiActions.responseCaptureToggled("b2"));
            }
        });

        expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
        act(() => store.dispatch(uiActions.provisionalTurnCleared()));
        expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    });

    test("disables controls while no game is in progress", () => {
        renderPanel(createSession());

        expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
        expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    });

    test("shows end turn, undo, and manual end game during active Free Play", () => {
        renderPanel(
            createSession(
                {
                    canUndo: true,
                    undoOwnerSide: "dragons",
                    lifecycle: "active"
                },
                {
                    phase: "move",
                    activeSide: "ravens"
                }
            ),
            {
                viewerRole: "ravens"
            },
            {
                user: { id: "player-ravens", displayName: "Raven Player", authType: "local" }
            }
        );

        const buttons = screen.getAllByRole("button");
        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
        expect(buttons.map((button) => button.textContent?.trim())).toEqual(["End Turn", "Undo", "End Game"]);
    });

    test("enables undo in bot games when the backend reports a grouped exchange is available", () => {
        renderPanel(
            createSession(
                {
                    canUndo: true,
                    undoOwnerSide: "dragons",
                    lifecycle: "active",
                    ravensBotId: "random"
                },
                {
                    phase: "move",
                    activeSide: "dragons"
                }
            ),
            {
                viewerRole: "dragons",
                ravensBot: { id: "random", displayName: "Randall" }
            }
        );

        expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
        expect(screen.queryByText("Undo reverses your last move and the bot reply.")).toBeNull();
    });

    test("enables undo for the player who made the last move", () => {
        renderPanel(
            createSession(
                {
                    canUndo: true,
                    undoOwnerSide: "dragons",
                    lifecycle: "active"
                },
                {
                    phase: "move",
                    activeSide: "ravens"
                }
            ),
            {
                viewerRole: "dragons"
            }
        );

        expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
        expect(screen.getByRole("button", { name: "End Game" })).toBeDisabled();
    });

    test("lets a player who owns both sides act and undo after the other side moves", () => {
        renderPanel(
            createSession(
                {
                    canUndo: true,
                    undoOwnerSide: "ravens",
                    lifecycle: "active",
                    dragonsPlayerUserId: "player-dragons",
                    ravensPlayerUserId: "player-dragons"
                },
                {
                    phase: "move",
                    activeSide: "ravens"
                }
            ),
            {
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-dragons", displayName: "Dragon Player" }
            },
            {
                user: { id: "player-dragons", displayName: "Dragon Player", authType: "local" }
            }
        );

        expect(screen.getByRole("button", { name: "End Turn" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
    });

    test("hides manual end controls for automatic configurations", () => {
        renderPanel(
            createSession(
                {
                    lifecycle: "active",
                    selectedRuleConfigurationId: "sherwood-rules"
                },
                {
                    phase: "move",
                    ruleConfigurationId: "sherwood-rules"
                }
            )
        );

        expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
        expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    });

    test("shows undo but not active-play controls after a game has finished", () => {
        renderPanel(
            createSession(
                {
                    lifecycle: "finished",
                    canUndo: true,
                    undoOwnerSide: "dragons"
                },
                {
                    turns: [{ type: "move", from: "a1", to: "a2" }, { type: "gameOver", outcome: "Dragons win" }]
                }
            )
        );

        expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
        expect(screen.queryByRole("button", { name: "End Game" })).toBeNull();
    });
});
