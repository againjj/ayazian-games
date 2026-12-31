import { describe, expect, test, vi, beforeEach } from "vitest";

import { createAppStore } from "../../../../../app/frontend/src/main/frontend/app/store.js";
import { createGameDraftActions } from "../../main/frontend/features/game/createGameSlice.js";
import { createAuthSession, createGameView, createSession } from "./fixtures.js";
import { ApiRequestError } from "@ayaziangames/platform-frontend/api-client";

const {
    createGameSessionMock,
    fetchGameViewMock,
    sendGameCommandRequestMock
} = vi.hoisted(() => ({
    createGameSessionMock: vi.fn(),
    fetchGameViewMock: vi.fn(),
    sendGameCommandRequestMock: vi.fn()
}));

vi.mock("../../main/frontend/game-client.js", () => ({
    createGameSession: createGameSessionMock,
    fetchGameView: fetchGameViewMock,
    sendGameCommandRequest: sendGameCommandRequestMock
}));

import {
    applyServerSessionFromStream,
    assignBotOpponent,
    assignPlayerSeat,
    claimSide,
    completeTurn,
    createGame,
    openGame,
    returnToLobby,
    sendCommand,
    undoMove
} from "../../main/frontend/features/game/gameThunks.js";

import { uiActions } from "../../main/frontend/features/ui/uiSlice.js";
import { selectCanViewerUndo, selectDisplayedSnapshot } from "../../main/frontend/features/game/gameSelectors.js";

describe("gameThunks", () => {
    test.each([false, true])("undo clears local drafts before backend history (owns both seats: %s)", async (ownsBoth) => {
        const session = createSession({
            lifecycle: "active",
            canUndo: ownsBoth,
            undoOwnerSide: ownsBoth ? "ravens" : null,
            ravensPlayerUserId: ownsBoth ? "player-dragons" : "player-ravens"
        }, {
            phase: "move", board: { a1: "dragon", b2: "raven" }
        });
        const store = createAppStore({
            auth: { session: createAuthSession() },
            game: {
                session,
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Player" },
                ravensPlayer: { id: ownsBoth ? "player-dragons" : "player-ravens", displayName: "Player" }
            }
        });
        const originalSession = store.getState().game.session;
        for (const draft of ["move", "move with capture", "capture response"]) {
            if (draft === "capture response") {
                store.dispatch(uiActions.responseCaptureToggled("b2"));
            } else {
                store.dispatch(uiActions.provisionalMoveSet({ origin: "a1", destination: "a2" }));
                if (draft === "move with capture") store.dispatch(uiActions.provisionalCaptureToggled("b2"));
            }
            expect(selectCanViewerUndo(store.getState())).toBe(true);

            await store.dispatch(undoMove());

            expect(store.getState().ui.provisionalTurn).toBeNull();
            expect(store.getState().ui.responseCapturedSquares).toEqual([]);
            expect(store.getState().ui.selectedSquare).toBeNull();
            expect(store.getState().game.session).toBe(originalSession);
            expect(selectDisplayedSnapshot(store.getState())).toBe(originalSession?.snapshot);
            expect(selectCanViewerUndo(store.getState())).toBe(ownsBoth);
            expect(sendGameCommandRequestMock).not.toHaveBeenCalled();
            expect(fetchGameViewMock).not.toHaveBeenCalled();
        }
        if (ownsBoth) {
            sendGameCommandRequestMock.mockResolvedValue({ game: session });
            await store.dispatch(undoMove());
            expect(sendGameCommandRequestMock).toHaveBeenCalledExactlyOnceWith(session, { type: "undo" });
        }
    });

    test("undo sends the existing backend command when no local draft remains", async () => {
        const session = createSession({ canUndo: true, undoOwnerSide: "dragons" });
        sendGameCommandRequestMock.mockResolvedValue({ game: session });
        const store = createAppStore({ game: { session }, ui: { selectedSquare: "a1" } });

        await store.dispatch(undoMove());

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(session, { type: "undo" });
        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    beforeEach(() => {
        createGameSessionMock.mockReset();
        fetchGameViewMock.mockReset();
        sendGameCommandRequestMock.mockReset();
    });

    test("public stream snapshot cannot dismiss the mover's private pending popup", async () => {
        const privateSession = createSession(
            { version: 1, explicitCaptures: true, selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "response", activeSide: "dragons", ruleConfigurationId: "sherwood-rules",
                pendingMove: { type: "move", from: "b4", to: "b1", capturedSquares: ["c5"] }
            }
        );
        const publicSession = createSession(
            { version: 1, explicitCaptures: true, selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "move", activeSide: "dragons", ruleConfigurationId: "sherwood-rules",
                pendingMove: null,
                turns: [{ type: "move", from: "b4", to: "b1", capturedSquares: [] }]
            }
        );
        const store = createAppStore({ game: { session: privateSession } });

        await store.dispatch(applyServerSessionFromStream(publicSession));

        expect(store.getState().game.session?.snapshot.phase).toBe("response");
        expect(store.getState().game.session?.snapshot.pendingMove?.capturedSquares).toEqual(["c5"]);
        expect(fetchGameViewMock).not.toHaveBeenCalled();
    });

    test("createGame submits the active draft and stores the created session", async () => {
        const session = createSession({ id: "game-101" });
        createGameSessionMock.mockResolvedValue(session);
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());
        store.dispatch(createGameDraftActions.setupSquareCycled("a1"));

        const createdGameId = await store.dispatch(createGame("ravens-and-dragons"));

        expect(createdGameId).toBe("game-101");
        expect(createGameSessionMock).toHaveBeenCalledWith("ravens-and-dragons", {
            ruleConfigurationId: "free-play",
            startingSide: "ravens",
            boardSize: 7,
            publiclyListed: true,
            explicitCaptures: true,
            board: {
                a1: "raven"
            }
        });
        expect(store.getState().game.session?.id).toBe("game-101");
        expect(store.getState().game.currentGameId).toBe("game-101");
        expect(store.getState().game.view).toBe("lobby");
        expect(store.getState().game.isSubmitting).toBe(false);
    });

    test("createGame submits an explicitly disabled turn configuration", async () => {
        const session = createSession({ id: "game-102", explicitCaptures: false });
        createGameSessionMock.mockResolvedValue(session);
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());
        store.dispatch(createGameDraftActions.explicitCapturesSet(false));

        await store.dispatch(createGame("ravens-and-dragons"));

        expect(createGameSessionMock).toHaveBeenCalledWith(
            "ravens-and-dragons",
            expect.objectContaining({ explicitCaptures: false })
        );
    });

    test("createGame shows a server-down message when the create request does not respond", async () => {
        createGameSessionMock.mockRejectedValue(new TypeError("Failed to fetch"));
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());

        const createdGameId = await store.dispatch(createGame("ravens-and-dragons"));

        expect(createdGameId).toBeNull();
        expect(store.getState().game.feedbackMessage).toBe("The server is down. Please wait and try again later.");
        expect(store.getState().createGame.isActive).toBe(true);
    });

    test("createGame signs out when the server rejects stale auth", async () => {
        createGameSessionMock.mockRejectedValue(new ApiRequestError("You must sign in before creating a game.", 401));
        const store = createAppStore({
            auth: {
                session: createAuthSession({ oauthProviders: ["google"] })
            }
        });
        store.dispatch(createGameDraftActions.createModeEntered());

        const createdGameId = await store.dispatch(createGame("ravens-and-dragons"));

        expect(createdGameId).toBeNull();
        expect(store.getState().auth.session.authenticated).toBe(false);
        expect(store.getState().auth.session.user).toBeNull();
        expect(store.getState().auth.session.oauthProviders).toEqual(["google"]);
        expect(store.getState().game.feedbackMessage).toBe("Your session expired. Please sign in again.");
        expect(store.getState().game.isSubmitting).toBe(false);
    });

    test("openGame enters the game view for a valid game id", async () => {
        const gameView = createGameView({ id: "game-202" });
        fetchGameViewMock.mockResolvedValue(gameView);
        const store = createAppStore();

        const loaded = await store.dispatch(openGame("game-202"));

        expect(loaded).toBe(true);
        expect(fetchGameViewMock).toHaveBeenCalledWith("game-202");
        expect(store.getState().game.view).toBe("game");
        expect(store.getState().game.currentGameId).toBe("game-202");
        expect(store.getState().game.session?.id).toBe("game-202");
        expect(store.getState().auth.session.user?.id).toBe("player-dragons");
    });

    test("openGame keeps the requested game route active and shows feedback for an invalid game id", async () => {
        fetchGameViewMock.mockRejectedValue(new Error("missing"));
        const store = createAppStore();

        const loaded = await store.dispatch(openGame("missing-game"));

        expect(loaded).toBe(false);
        expect(store.getState().game.view).toBe("game");
        expect(store.getState().game.currentGameId).toBe("missing-game");
        expect(store.getState().game.feedbackMessage).toBe('Unable to open game "missing-game".');
    });

    test("openGame shows a server-down message when the game view request does not respond", async () => {
        fetchGameViewMock.mockRejectedValue(new TypeError("Failed to fetch"));
        const store = createAppStore();

        const loaded = await store.dispatch(openGame("game-303"));

        expect(loaded).toBe(false);
        expect(store.getState().game.feedbackMessage).toBe("The server is down. Please wait and try again later.");
    });

    test("openGame does not label non-network type errors as server downtime", async () => {
        fetchGameViewMock.mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'id')"));
        const store = createAppStore();

        const loaded = await store.dispatch(openGame("sample-game"));

        expect(loaded).toBe(false);
        expect(store.getState().game.feedbackMessage).toBe('Unable to open game "sample-game".');
    });

    test("claimSide refreshes the current game view after a successful claim", async () => {
        sendGameCommandRequestMock.mockResolvedValue({
            game: createSession({ id: "game-404", dragonsPlayerUserId: "player-dragons", ravensPlayerUserId: "player-ravens" })
        });
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-404", ravensPlayerUserId: null },
                {},
                {
                    ravensPlayer: null
                }
            )
        );
        const store = createAppStore({
            auth: {
                session: createAuthSession()
            },
            game: {
                view: "game",
                currentGameId: "game-404",
                session: createSession({ id: "game-404", ravensPlayerUserId: null }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: null
            }
        });

        await store.dispatch(claimSide("ravens"));

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "game-404" }),
            { type: "claim-side", side: "ravens" }
        );
        expect(fetchGameViewMock).toHaveBeenCalledWith("game-404");
    });

    test("assignPlayerSeat sends the selected player and target side", async () => {
        sendGameCommandRequestMock.mockResolvedValue({
            game: createSession({ id: "game-414", ravensPlayerUserId: "other-player" })
        });
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-414", ravensPlayerUserId: "other-player" },
                {},
                {
                    ravensPlayer: { id: "other-player", displayName: "Other Player" }
                }
            )
        );
        const store = createAppStore({
            game: {
                view: "game",
                currentGameId: "game-414",
                session: createSession({ id: "game-414", ravensPlayerUserId: null }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: null
            }
        });

        await store.dispatch(assignPlayerSeat("ravens", "other-player"));

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "game-414" }),
            { type: "assign-player-seat", side: "ravens", playerUserId: "other-player" }
        );
        expect(fetchGameViewMock).toHaveBeenCalledWith("game-414");
    });

    test("sendCommand signs the viewer out and refreshes the game view after a 401 response", async () => {
        sendGameCommandRequestMock.mockResolvedValue({
            status: 401,
            errorMessage: "Sign in required."
        });
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-505" },
                {},
                {
                    currentUser: null,
                    viewerRole: null
                }
            )
        );
        const store = createAppStore({
            auth: {
                session: createAuthSession({ oauthProviders: ["google"] })
            },
            game: {
                view: "game",
                currentGameId: "game-505",
                session: createSession({ id: "game-505" }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            }
        });

        await store.dispatch(sendCommand({ type: "undo" }));

        expect(fetchGameViewMock).toHaveBeenCalledWith("game-505");
        expect(store.getState().auth.session.authenticated).toBe(false);
        expect(store.getState().auth.session.oauthProviders).toEqual(["google"]);
        expect(store.getState().game.viewerRole).toBeNull();
        expect(store.getState().game.feedbackMessage).toBeNull();
    });

    test("assignBotOpponent refreshes the current game view after a successful assignment", async () => {
        sendGameCommandRequestMock.mockResolvedValue({
            game: createSession({ id: "game-515", ravensBotId: "minimax", canUndo: false })
        });
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-515", ravensBotId: "minimax", canUndo: false },
                {},
                {
                    ravensPlayer: null,
                    ravensBot: { id: "minimax", displayName: "Maxine" },
                    availableBots: [
                        { id: "random", displayName: "Randall" },
                        { id: "simple", displayName: "Simon" },
                        { id: "minimax", displayName: "Maxine" },
                        { id: "deep-minimax", displayName: "Alphie" }
                    ]
                }
            )
        );
        const store = createAppStore({
            auth: {
                session: createAuthSession()
            },
            game: {
                view: "game",
                currentGameId: "game-515",
                session: createSession({ id: "game-515", ravensPlayerUserId: null, ravensBotId: null }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: null,
                availableBots: [
                    { id: "random", displayName: "Randall" },
                    { id: "simple", displayName: "Simon" },
                    { id: "minimax", displayName: "Maxine" },
                    { id: "deep-minimax", displayName: "Alphie" }
                ]
            }
        });

        await store.dispatch(assignBotOpponent("minimax"));

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "game-515" }),
            { type: "assign-bot-opponent", botId: "minimax" }
        );
        expect(fetchGameViewMock).toHaveBeenCalledWith("game-515");
    });

    test("assignBotOpponent marks the pending bot seat while the request is in flight", async () => {
        let resolveRequest: ((value: { data: ReturnType<typeof createSession> }) => void) | null = null;
        sendGameCommandRequestMock.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveRequest = resolve as unknown as typeof resolveRequest;
                })
        );
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-516", ravensBotId: "simple" },
                {},
                {
                    ravensPlayer: null,
                    ravensBot: { id: "simple", displayName: "Simon" },
                    availableBots: [
                        { id: "random", displayName: "Randall" },
                        { id: "simple", displayName: "Simon" }
                    ]
                }
            )
        );
        const store = createAppStore({
            auth: {
                session: createAuthSession()
            },
            game: {
                view: "game",
                currentGameId: "game-516",
                session: createSession({ id: "game-516", ravensPlayerUserId: null, ravensBotId: null }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: null,
                availableBots: [
                    { id: "random", displayName: "Randall" },
                    { id: "simple", displayName: "Simon" }
                ]
            }
        });

        const pendingDispatch = store.dispatch(assignBotOpponent("simple"));

        expect(store.getState().game.pendingBotAssignment).toEqual({ side: "ravens", botId: "simple" });

        resolveRequest?.({
            game: createSession({ id: "game-516", ravensBotId: "simple", canUndo: false })
        } as unknown as { data: ReturnType<typeof createSession> });
        await pendingDispatch;

        expect(store.getState().game.pendingBotAssignment).toBeNull();
    });

    test("claimSide refreshes the game view after a 403 response without clearing OAuth providers", async () => {
        sendGameCommandRequestMock.mockResolvedValue({
            status: 403,
            errorMessage: "Seat already taken."
        });
        fetchGameViewMock.mockResolvedValue(
            createGameView(
                { id: "game-606" },
                {},
                {
                    viewerRole: null
                }
            )
        );
        const store = createAppStore({
            auth: {
                session: createAuthSession({ oauthProviders: ["google"] })
            },
            game: {
                view: "game",
                currentGameId: "game-606",
                session: createSession({ id: "game-606" }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            }
        });

        await store.dispatch(claimSide("ravens"));

        expect(fetchGameViewMock).toHaveBeenCalledWith("game-606");
        expect(store.getState().auth.session.oauthProviders).toEqual(["google"]);
        expect(store.getState().game.feedbackMessage).toBeNull();
    });

    test("sendCommand shows a server-down message when the command request fails to reach the server", async () => {
        sendGameCommandRequestMock.mockRejectedValue(new TypeError("Failed to fetch"));
        const store = createAppStore({
            game: {
                view: "game",
                currentGameId: "game-707",
                session: createSession({ id: "game-707" }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            }
        });

        await store.dispatch(sendCommand({ type: "undo" }));

        expect(store.getState().game.feedbackMessage).toBe("The server is down. Please wait and try again later.");
        expect(store.getState().game.isSubmitting).toBe(false);
    });

    test("claimSide shows a server-down message when the claim request fails to reach the server", async () => {
        sendGameCommandRequestMock.mockRejectedValue(new TypeError("Failed to fetch"));
        const store = createAppStore({
            game: {
                view: "game",
                currentGameId: "game-808",
                session: createSession({ id: "game-808" }),
                viewerRole: "spectator",
                dragonsPlayer: null,
                ravensPlayer: null
            }
        });

        await store.dispatch(claimSide("dragons"));

        expect(store.getState().game.feedbackMessage).toBe("The server is down. Please wait and try again later.");
        expect(store.getState().game.isSubmitting).toBe(false);
    });

    test("returnToLobby clears the active game session and local selection", async () => {
        const store = createAppStore({
            game: {
                view: "game",
                currentGameId: "game-303",
                session: createSession({ id: "game-303" }),
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            },
            ui: {
                selectedSquare: "a1"
            }
        });

        store.dispatch(returnToLobby());

        expect(store.getState().game.view).toBe("lobby");
        expect(store.getState().game.currentGameId).toBeNull();
        expect(store.getState().game.session).toBeNull();
        expect(store.getState().ui.selectedSquare).toBeNull();
    });

    test("completeTurn submits a Free Play move and all selected captures in one command", async () => {
        const current = createSession(
            { id: "game-909", explicitCaptures: false, lifecycle: "active" },
            {
                phase: "move",
                board: { a1: "dragon", b2: "raven", c2: "raven", d4: "gold" }
            }
        );
        const committed = createSession(
            { id: "game-909", version: 2, explicitCaptures: false, lifecycle: "active" },
            {
                ...current.snapshot,
                board: { a2: "dragon", d4: "gold" },
                phase: "move",
                activeSide: "ravens",
                pendingMove: null,
                turns: [{ type: "move", from: "a1", to: "a2", capturedSquares: ["b2", "c2"] }]
            }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: committed });
        const store = createAppStore({
            game: {
                session: current,
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            },
            ui: {
                selectedSquare: "a2",
                provisionalTurn: { origin: "a1", destination: "a2", capturedSquares: ["b2", "c2"] }
            }
        });

        await store.dispatch(completeTurn());

        expect(sendGameCommandRequestMock).toHaveBeenCalledOnce();
        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(current, {
            type: "move-piece",
            origin: "a1",
            destination: "a2",
            capturedSquares: ["b2", "c2"]
        });
        expect(store.getState().ui.provisionalTurn).toBeNull();
    });

    test("completeTurn submits the marked Sherwood captures", async () => {
        const current = createSession(
            {
                id: "game-910",
                explicitCaptures: true,
                lifecycle: "active",
                selectedRuleConfigurationId: "sherwood-rules"
            },
            {
                phase: "move",
                ruleConfigurationId: "sherwood-rules",
                board: { a4: "raven", c4: "dragon", g7: "gold" },
                activeSide: "ravens"
            }
        );
        const committed = createSession(
            {
                id: "game-910",
                version: 2,
                explicitCaptures: true,
                lifecycle: "active",
                selectedRuleConfigurationId: "sherwood-rules"
            },
            {
                ...current.snapshot,
                board: { b4: "raven", g7: "gold" },
                activeSide: "dragons",
                turns: [{ type: "move", from: "a4", to: "b4", capturedSquares: ["c4"] }]
            }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: committed });
        const store = createAppStore({
            game: {
                session: current,
                viewerRole: "ravens",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            },
            ui: {
                selectedSquare: "b4",
                provisionalTurn: { origin: "a4", destination: "b4", capturedSquares: ["c4"] }
            }
        });

        await store.dispatch(completeTurn());

        expect(sendGameCommandRequestMock).toHaveBeenCalledOnce();
        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(current, {
            type: "move-piece",
            origin: "a4",
            destination: "b4",
            capturedSquares: ["c4"]
        });
    });

    test("completeTurn submits a selected response capture only after End Turn", async () => {
        const current = createSession(
            { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "move",
                ruleConfigurationId: "sherwood-rules",
                activeSide: "dragons",
                board: { b1: "raven", c1: "dragon", g7: "gold" },
                pendingMove: null,
                turns: [{ type: "move", from: "b4", to: "b1", capturedSquares: [] }]
            }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: createSession({ version: 2 }) });
        const store = createAppStore({ game: { session: current }, ui: { selectedSquare: "b1", responseCapturedSquares: ["b1"] } });

        expect(sendGameCommandRequestMock).not.toHaveBeenCalled();
        await store.dispatch(completeTurn());

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(current, {
            type: "respond-capture", capturedSquares: ["b1"]
        });
    });

    test("completeTurn submits multiple response captures together and clears the selection", async () => {
        const current = createSession(
            { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
            { phase: "move", ruleConfigurationId: "sherwood-rules", activeSide: "ravens",
                board: { d3: "dragon", d2: "raven", e4: "gold", e3: "raven", e5: "raven", f4: "raven" },
                turns: [{ type: "move", from: "d4", to: "e4", capturedSquares: [] }] }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: createSession({ version: current.version + 1 }) });
        const store = createAppStore({ game: { session: current },
            ui: { selectedSquare: "d3", responseCapturedSquares: ["d3", "e4"] } });
        await store.dispatch(applyServerSessionFromStream(current));
        expect(store.getState().ui.selectedSquare).toBe("d3");
        expect(store.getState().ui.responseCapturedSquares).toEqual(["d3", "e4"]);
        await store.dispatch(completeTurn());
        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(current, {
            type: "respond-capture", capturedSquares: ["d3", "e4"]
        });
        expect(store.getState().ui.responseCapturedSquares).toEqual([]);
    });

    test("completeTurn submits a normal move while a capture response is pending", async () => {
        const current = createSession(
            { explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "move",
                ruleConfigurationId: "sherwood-rules",
                activeSide: "dragons",
                board: { b1: "raven", c1: "dragon", c5: "dragon", g7: "gold" },
                pendingMove: null,
                turns: [{ type: "move", from: "b4", to: "b1", capturedSquares: [] }]
            }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: createSession(
            { version: 2, explicitCaptures: true, selectedRuleConfigurationId: "sherwood-rules" },
            { activeSide: "dragons", turns: [{
                type: "move", from: "b4", to: "b1", capturedSquares: ["c5"], captureResponse: "declined"
            }] }
        ) });
        const store = createAppStore({
            game: { session: current },
            ui: { provisionalTurn: { origin: "c1", destination: "c2", capturedSquares: [] } }
        });

        await store.dispatch(completeTurn());

        expect(sendGameCommandRequestMock).toHaveBeenCalledWith(current, {
            type: "move-piece", origin: "c1", destination: "c2", capturedSquares: []
        });
        expect(store.getState().ui.shownDeclineVersion).toBe(2);
    });

    test("zero-mark response move completes without a decline popup", async () => {
        const current = createSession(
            { version: 1, explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "move", activeSide: "dragons", ruleConfigurationId: "sherwood-rules",
                board: { b1: "raven", c1: "dragon", g7: "gold" },
                turns: [{ type: "move", from: "b4", to: "b1", capturedSquares: [] }]
            }
        );
        const completed = createSession(
            { version: 2, explicitCaptures: true, lifecycle: "active", selectedRuleConfigurationId: "sherwood-rules" },
            {
                phase: "move", activeSide: "ravens", ruleConfigurationId: "sherwood-rules",
                turns: [
                    { type: "move", from: "b4", to: "b1", capturedSquares: [] },
                    { type: "move", from: "c1", to: "c2", capturedSquares: [] }
                ]
            }
        );
        sendGameCommandRequestMock.mockResolvedValue({ game: completed });
        const store = createAppStore({
            game: { session: current },
            ui: { provisionalTurn: { origin: "c1", destination: "c2", capturedSquares: [] } }
        });

        await store.dispatch(completeTurn());

        expect(store.getState().game.session?.snapshot.activeSide).toBe("ravens");
        expect(store.getState().ui.shownDeclineVersion).toBeNull();
    });

    test("completeTurn does nothing for an immediate Sherwood game", async () => {
        const current = createSession(
            {
                id: "game-911",
                explicitCaptures: false,
                lifecycle: "active",
                selectedRuleConfigurationId: "sherwood-rules"
            },
            { phase: "move", ruleConfigurationId: "sherwood-rules" }
        );
        const store = createAppStore({
            game: {
                session: current,
                viewerRole: "dragons",
                dragonsPlayer: { id: "player-dragons", displayName: "Dragon Player" },
                ravensPlayer: { id: "player-ravens", displayName: "Raven Player" }
            },
            ui: {
                provisionalTurn: { origin: "a1", destination: "a2", capturedSquares: [] }
            }
        });

        await store.dispatch(completeTurn());

        expect(sendGameCommandRequestMock).not.toHaveBeenCalled();
    });

});
