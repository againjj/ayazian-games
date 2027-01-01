import { useEffect, useState } from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { App } from "../../main/frontend/App.js";
import { useGameRoute } from "../../main/frontend/hooks/useGameRoute.js";
import type { AppDispatch } from "../../main/frontend/app/store.js";
import { authActions } from "../../main/frontend/features/auth/authSlice.js";
import { createGameView } from "./fixtures.js";
import { renderWithStore } from "./test-utils.js";
import type { GameEntry } from "@ayaziangames/platform-frontend/game-entry";
import { gameActions } from "ravens-and-dragons-frontend/app-integration";

const {
    fetchAuthSessionMock,
    createGameSessionMock,
    fetchGameViewMock,
    fetchGameMetadataMock,
    fetchLocalProfileMock,
    fetchPlayerGamesMock,
    openPlayerGamesStreamMock,
    loginAsGuestMock,
    logoutRequestMock,
    sendGameCommandRequestMock,
    useFullscreenMock
} = vi.hoisted(() => ({
    fetchAuthSessionMock: vi.fn(),
    createGameSessionMock: vi.fn(),
    fetchGameViewMock: vi.fn(),
    fetchGameMetadataMock: vi.fn(),
    fetchLocalProfileMock: vi.fn(),
    fetchPlayerGamesMock: vi.fn(),
    openPlayerGamesStreamMock: vi.fn(),
    loginAsGuestMock: vi.fn(),
    logoutRequestMock: vi.fn(),
    sendGameCommandRequestMock: vi.fn(),
    useFullscreenMock: vi.fn()
}));

vi.mock("ravens-and-dragons-frontend/game-client", () => ({
    createGameSession: createGameSessionMock,
    fetchGameView: fetchGameViewMock,
    sendGameCommandRequest: sendGameCommandRequestMock,
    openGameStream: vi.fn()
}));

vi.mock("@ayaziangames/platform-frontend/api-client", () => ({
    authSessionExpiredEventType: "ayaziangames:auth-session-expired",
    serverUnavailableEventType: "ayaziangames:server-unavailable",
    serverUnavailableMessage: "The server is down. Please wait and try again later.",
    sessionExpiredMessage: "Your session expired. Please sign in again.",
    createResponseError: async (response: Response, fallbackMessage = "Request failed.") => {
        const error = new Error(fallbackMessage) as Error & { status?: number };
        error.status = response.status;
        return error;
    },
    fetchAuthSession: fetchAuthSessionMock,
    fetchLocalProfile: fetchLocalProfileMock,
    getOAuthLoginUrl: (provider: string) => `/oauth2/authorization/${provider}`,
    isServerUnavailableError: (error: unknown) => error instanceof Error && /failed to fetch/i.test(error.message),
    isUnauthorizedError: (error: unknown) => error instanceof Error && (error as Error & { status?: number }).status === 401,
    loginAsGuest: loginAsGuestMock,
    loginRequest: vi.fn(),
    logoutRequest: logoutRequestMock,
    notifyAuthSessionExpired: () => window.dispatchEvent(new CustomEvent("ayaziangames:auth-session-expired")),
    notifyServerUnavailable: () => window.dispatchEvent(new CustomEvent("ayaziangames:server-unavailable")),
    signupRequest: vi.fn()
}));

vi.mock("../../main/frontend/features/playerGames/playerGamesClient.js", () => ({
    fetchPlayerGames: fetchPlayerGamesMock,
    openPlayerGamesStream: openPlayerGamesStreamMock
}));

vi.mock("ravens-and-dragons-frontend/useGameSession", () => ({
    useGameSession: () => undefined
}));

vi.mock("ravens-and-dragons-frontend/useBoardSizing", () => ({
    useBoardSizing: () => undefined
}));

vi.mock("@ayaziangames/platform-frontend/hooks/useFullscreen", () => ({
    useFullscreen: useFullscreenMock
}));

const makeTestGameEntry = (
    slug: string,
    displayName: string,
    useSession: () => void
): GameEntry<AppDispatch> => ({
    identity: {
        slug,
        displayName
    },
    components: {
        CreateScreen: ({ gameName }) => (
            <section>
                <h1>{gameName}</h1>
            </section>
        ),
        PlayScreen: () => (
            <section>
                <h1>{displayName} game</h1>
            </section>
        )
    },
    lifecycle: {
        useSession,
        startGame: async () => null,
        openGame: () => undefined,
        returnToLobby: () => undefined,
        enterCreateMode: () => undefined,
        clearCreateMode: () => undefined
    }
});

const deferredGameLoad = () => {
    let resolve: (opened: boolean) => void = () => {};
    const promise = new Promise<boolean>((complete) => { resolve = complete; });
    return { promise, resolve };
};

describe("App routing", () => {
    beforeEach(() => {
        useFullscreenMock.mockReturnValue({
            isSupported: true,
            toggleFullscreen: async () => ({ message: null })
        });
        fetchAuthSessionMock.mockReset();
        createGameSessionMock.mockReset();
        fetchGameViewMock.mockReset();
        fetchGameMetadataMock.mockReset();
        fetchLocalProfileMock.mockReset();
        fetchPlayerGamesMock.mockReset();
        openPlayerGamesStreamMock.mockReset();
        loginAsGuestMock.mockReset();
        logoutRequestMock.mockReset();
        sendGameCommandRequestMock.mockReset();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: false,
            user: null
        });
        loginAsGuestMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        fetchPlayerGamesMock.mockResolvedValue([]);
        openPlayerGamesStreamMock.mockReturnValue(() => undefined);
        logoutRequestMock.mockResolvedValue(undefined);
        fetchLocalProfileMock.mockResolvedValue({
            id: "player-dragons",
            username: "player-dragons",
            displayName: "Dragon Player",
            authType: "local"
        });
        fetchGameMetadataMock.mockResolvedValue({
            ok: true,
            json: async () => ({ gameSlug: "ravens-and-dragons" })
        });
        vi.stubGlobal("fetch", fetchGameMetadataMock);
        document.title = "Ravens and Dragons";
        window.history.pushState({}, "", "/");
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        document.title = "";
        window.history.pushState({}, "", "/");
    });

    test("login and logout preserve the shared shell and logo", async () => {
        const user = userEvent.setup();
        window.history.pushState({}, "", "/login");
        const { container } = renderWithStore(<App />);
        await screen.findByRole("button", { name: "Continue as Guest" });
        const header = container.querySelector(".app-header");
        const footer = container.querySelector(".app-footer");
        const logo = screen.getByRole("img", { name: "Ayazian Games" });
        const fullscreen = screen.getByRole("button", { name: "Full screen" });

        fetchAuthSessionMock.mockResolvedValue(await loginAsGuestMock());
        await user.click(screen.getByRole("button", { name: "Continue as Guest" }));
        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(screen.getByRole("img", { name: "Ayazian Games" })).toBe(logo);
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Log Out" }));
        await screen.findByRole("button", { name: "Continue as Guest" });

        expect(container.querySelector(".app-header")).toBe(header);
        expect(container.querySelector(".app-footer")).toBe(footer);
        expect(screen.getByRole("img", { name: "Ayazian Games" })).toBe(logo);
        expect(screen.getByRole("button", { name: "Full screen" })).toBe(fullscreen);
        expect(screen.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
    });

    test("returning to the current lobby preserves its content and input", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/lobby");
        renderWithStore(<App />);
        const lobby = await screen.findByRole("heading", { name: "Start Fresh" });
        const input = screen.getByLabelText("Game ID");
        await user.type(input, "DRAFT");
        const authRequests = fetchAuthSessionMock.mock.calls.length;

        await user.click(screen.getByRole("link", { name: "Ayazian Games" }));

        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBe(lobby);
        expect(screen.getByLabelText("Game ID")).toBe(input);
        expect(input).toHaveValue("DRAFT");
        expect(fetchAuthSessionMock).toHaveBeenCalledTimes(authRequests);
    });

    test("game areas reset shared screen implementations without replacing the shell", async () => {
        const user = userEvent.setup();
        const first = makeTestGameEntry("first", "First", () => undefined);
        const second = makeTestGameEntry("second", "Second", () => undefined);
        const SharedCreateScreen = () => <input aria-label="Area draft" defaultValue="" />;
        first.components.CreateScreen = SharedCreateScreen;
        second.components.CreateScreen = SharedCreateScreen;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/first/create");
        const { container } = renderWithStore(<App gameEntries={[first, second]} />);
        const draft = await screen.findByLabelText("Area draft");
        await user.type(draft, "First area state");
        const header = container.querySelector(".app-header");
        const footer = container.querySelector(".app-footer");
        const logo = screen.getByRole("img", { name: "Ayazian Games" });
        const menu = screen.getByRole("button", { name: "Menu" });

        act(() => {
            window.history.pushState({}, "", "/second/create");
            window.dispatchEvent(new PopStateEvent("popstate"));
        });

        expect(screen.getByLabelText("Area draft")).not.toBe(draft);
        expect(screen.getByLabelText("Area draft")).toHaveValue("");
        expect(container.querySelector(".app-header")).toBe(header);
        expect(container.querySelector(".app-footer")).toBe(footer);
        expect(screen.getByRole("img", { name: "Ayazian Games" })).toBe(logo);
        expect(screen.getByRole("button", { name: "Menu" })).toBe(menu);
    });

    test("history transitions preserve the shell across every content area", async () => {
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: { id: "player-dragons", displayName: "Dragon Player", authType: "local" }
        });
        window.history.pushState({}, "", "/lobby");
        const { container } = renderWithStore(<App gameEntries={[entry]} />);
        await screen.findByRole("heading", { name: "Start Fresh" });
        const shell = [".app-header", ".app-footer", ".header-home-link", ".header-logo", ".page-content"];
        const nodes = shell.map((selector) => container.querySelector(selector));
        const menu = screen.getByRole("button", { name: "Menu" });
        const fullscreen = screen.getByRole("button", { name: "Full screen" });

        for (const [path, heading] of [
            ["/ravens-and-dragons/create", "Ravens and Dragons"],
            ["/profile", "Profile"],
            ["/g/FIRST", "Ravens and Dragons game"],
            ["/g/SECOND", "Ravens and Dragons game"],
            ["/lobby", "Start Fresh"],
            ["/unknown", "Start Fresh"],
            ["/", "Start Fresh"]
        ]) {
            act(() => {
                window.history.pushState({}, "", path);
                window.dispatchEvent(new PopStateEvent("popstate"));
            });
            await screen.findByRole("heading", { name: heading });
            shell.forEach((selector, index) => expect(container.querySelector(selector)).toBe(nodes[index]));
            expect(screen.getByRole("button", { name: "Menu" })).toBe(menu);
            expect(screen.getByRole("button", { name: "Full screen" })).toBe(fullscreen);
        }
    });

    test("returning to the lobby keeps its content mounted during the session refresh", async () => {
        const user = userEvent.setup();
        const session = { authenticated: true, user: createGameView().currentUser };
        fetchAuthSessionMock.mockResolvedValue(session);
        window.history.pushState({}, "", "/ravens-and-dragons/create");
        renderWithStore(<App />);
        await screen.findByRole("button", { name: "Start Game" });
        let finishRefresh: (value: typeof session) => void = () => {};
        fetchAuthSessionMock.mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }));

        await user.click(screen.getByRole("link", { name: "Ayazian Games" }));
        const lobby = screen.getByRole("heading", { name: "Start Fresh" });
        const input = screen.getByLabelText("Game ID");
        await user.type(input, "DRAFT");
        await act(async () => { finishRefresh(session); });

        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBe(lobby);
        expect(screen.getByLabelText("Game ID")).toBe(input);
        expect(input).toHaveValue("DRAFT");
    });

    test("returning to the current lobby cancels a pending game open without resetting content", async () => {
        const user = userEvent.setup();
        const load = deferredGameLoad();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        entry.lifecycle.openGame = () => load.promise;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/lobby");
        renderWithStore(<App gameEntries={[entry]} />);
        const lobby = await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "PENDING");
        await user.click(screen.getByRole("button", { name: "Open Game" }));
        await user.click(screen.getByRole("link", { name: "Ayazian Games" }));
        await act(async () => { load.resolve(true); });

        expect(window.location.pathname).toBe("/lobby");
        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBe(lobby);
        expect(screen.getByLabelText("Game ID")).toHaveValue("PENDING");
    });

    test("opening and closing the header menu does not rerender the game area", async () => {
        const user = userEvent.setup();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const playScreen = vi.fn(() => <input aria-label="Game interaction" defaultValue="" />);
        entry.components.PlayScreen = playScreen;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/g/CURRENT");
        renderWithStore(<App gameEntries={[entry]} />);
        const input = await screen.findByLabelText("Game interaction");
        await user.type(input, "Keep playing");
        const renders = playScreen.mock.calls.length;

        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("button", { name: "Menu" }));

        expect(playScreen).toHaveBeenCalledTimes(renders);
        expect(screen.getByLabelText("Game interaction")).toBe(input);
        expect(input).toHaveValue("Keep playing");
    });

    test.each(["lobby", "create", "profile", "navigate-game", "open-game"])(
        "navigating to the current destination is a no-op: %s", async (destination) => {
            const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
            const entries = [entry];
            const openGame = vi.fn();
            const clearDraft = vi.fn();
            const clearView = vi.fn();
            const enterDraft = vi.fn();
            Object.assign(entry.lifecycle, {
                openGame, clearCreateMode: clearDraft, returnToLobby: clearView, enterCreateMode: enterDraft
            });
            let route: ReturnType<typeof useGameRoute>;
            const Probe = () => {
                const [, setActiveGameSlug] = useState<string | null>(null);
                route = useGameRoute(entries, entry, setActiveGameSlug);
                return <output>{route.page}</output>;
            };
            const path = destination === "create" ? "/ravens-and-dragons/create"
                : destination.endsWith("game") ? "/g/CURRENT" : `/${destination}`;
            window.history.pushState({}, "", path);
            renderWithStore(<Probe />, { preloadedState: {
                auth: { loadState: "ready", session: {
                    authenticated: true,
                    user: { id: "local", displayName: "Local", authType: "local" },
                    oauthProviders: []
                } }
            } });
            await waitFor(() => expect(route.page).toBe(destination.endsWith("game") ? "game" : destination));
            const historyLength = window.history.length;
            const fetchCalls = fetchGameMetadataMock.mock.calls.length;
            [openGame, clearDraft, clearView, enterDraft].forEach((spy) => spy.mockClear());

            await act(async () => {
                if (destination === "lobby") route.navigateToLobby();
                if (destination === "create") route.navigateToCreate(entry.identity.slug);
                if (destination === "profile") route.navigateToProfile();
                if (destination === "navigate-game") await route.navigateToGame("CURRENT");
                if (destination === "open-game") expect(await route.openGameFromLobby("CURRENT")).toEqual({ opened: true });
            });

            expect(window.history.length).toBe(historyLength);
            expect(fetchGameMetadataMock).toHaveBeenCalledTimes(fetchCalls);
            [openGame, clearDraft, clearView, enterDraft].forEach((spy) => expect(spy).not.toHaveBeenCalled());
        }
    );

    test("uses the app title during transient loading", async () => {
        fetchAuthSessionMock.mockReturnValue(new Promise(() => undefined));

        renderWithStore(<App />);

        await waitFor(() => {
            expect(document.title).toBe("Ayazian Games");
        });
    });

    test("shows local-only MTG when the server registers it", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        fetchGameMetadataMock.mockImplementation(async (url: string) => {
            if (url === "/api/games/modules") {
                return {
                    ok: true,
                    json: async () => [
                        { slug: "tic-tac-toe", displayName: "Tic-Tac-Toe" },
                        { slug: "gin-rummy", displayName: "Gin Rummy" },
                        { slug: "lunar-base", displayName: "Lunar Base" },
                        { slug: "mtg", displayName: "Magic: the Gathering" },
                        { slug: "ravens-and-dragons", displayName: "Ravens and Dragons" }
                    ]
                };
            }
            if (url === "/api/games/public") {
                return {
                    ok: true,
                    json: async () => []
                };
            }
            return {
                ok: true,
                json: async () => ({ gameSlug: "ravens-and-dragons" })
            };
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        expect(await screen.findByRole("option", { name: "Magic: the Gathering" })).toBeInTheDocument();
    });

    test("unauthenticated users loading a game route are redirected to /login and then back after login", async () => {
        const user = userEvent.setup();
        const pushStateSpy = vi.spyOn(window.history, "pushState");
        const replaceStateSpy = vi.spyOn(window.history, "replaceState");
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "CFGHJMP" }));
        window.history.pushState({}, "", "/g/CFGHJMP");
        pushStateSpy.mockClear();

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/g/CFGHJMP");
        expect(document.title).toBe("Ayazian Games: Login");
        expect(replaceStateSpy).toHaveBeenCalledWith({}, "", "/login?next=%2Fg%2FCFGHJMP");

        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });

        await user.click(screen.getByRole("button", { name: "Continue as Guest" }));
        expect(fetchGameViewMock).toHaveBeenCalledWith("CFGHJMP");
        expect(window.location.pathname).toBe("/g/CFGHJMP");
        expect(replaceStateSpy).toHaveBeenCalledWith({}, "", "/g/CFGHJMP");
        expect(pushStateSpy).not.toHaveBeenCalledWith({}, "", "/g/CFGHJMP");
        pushStateSpy.mockRestore();
        replaceStateSpy.mockRestore();
    });

    test("guest login after an expired game session returns to the game route", async () => {
        const user = userEvent.setup();
        const replaceStateSpy = vi.spyOn(window.history, "replaceState");
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPF2XHF" }));
        window.history.pushState({}, "", "/g/MPF2XHF");

        renderWithStore(<App />);

        await waitFor(() => {
            expect(fetchGameViewMock).toHaveBeenCalledWith("MPF2XHF");
        });

        act(() => {
            window.dispatchEvent(new CustomEvent("ayaziangames:auth-session-expired"));
        });

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/g/MPF2XHF");

        fetchGameViewMock.mockClear();
        await user.click(screen.getByRole("button", { name: "Continue as Guest" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/g/MPF2XHF");
        });
        expect(fetchGameViewMock).toHaveBeenCalledWith("MPF2XHF");
        expect(replaceStateSpy).toHaveBeenCalledWith({}, "", "/g/MPF2XHF");
        expect(screen.getByRole("region", { name: "Game information" })).toBeInTheDocument();
        replaceStateSpy.mockRestore();
    });

    test("login redirects to a Tic-Tac-Toe game by resolving the game route before opening it", async () => {
        const user = userEvent.setup();
        const ravensOpenGame = vi.fn();
        const ticTacToeOpenGame = vi.fn();
        const ravensGame = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const ticTacToeGame = makeTestGameEntry("tic-tac-toe", "Tic-Tac-Toe", () => undefined);
        ravensGame.lifecycle.openGame = ravensOpenGame;
        ticTacToeGame.lifecycle.openGame = ticTacToeOpenGame;
        let resolveGameMetadata: (response: { ok: boolean; json: () => Promise<{ gameSlug: string }> }) => void = () => {};
        fetchGameMetadataMock.mockReturnValue(new Promise((resolve) => {
            resolveGameMetadata = resolve;
        }));
        window.history.pushState({}, "", "/g/9W5RJHQ");

        renderWithStore(<App gameEntries={[ravensGame, ticTacToeGame]} />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");

        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });

        await user.click(screen.getByRole("button", { name: "Continue as Guest" }));

        await screen.findByText("Loading...");
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
        expect(ravensOpenGame).not.toHaveBeenCalled();
        expect(ticTacToeOpenGame).not.toHaveBeenCalled();
        resolveGameMetadata({
            ok: true,
            json: async () => ({ gameSlug: "tic-tac-toe" })
        });

        await waitFor(() => {
            expect(ticTacToeOpenGame).toHaveBeenCalledWith(expect.anything(), "9W5RJHQ");
        });
        expect(ticTacToeOpenGame).toHaveBeenCalledTimes(1);
        expect(ravensOpenGame).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe("/g/9W5RJHQ");
        expect(screen.getByRole("heading", { name: "Tic-Tac-Toe game" })).toBeInTheDocument();
        await waitFor(() => {
            expect(document.title).toBe("Ayazian Games: Tic-Tac-Toe (9W5RJHQ)");
        });
    });

    test("late game route metadata does not activate a game after leaving the route", async () => {
        const ravensOpenGame = vi.fn();
        const ticTacToeOpenGame = vi.fn();
        const ravensGame = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const ticTacToeGame = makeTestGameEntry("tic-tac-toe", "Tic-Tac-Toe", () => undefined);
        ravensGame.lifecycle.openGame = ravensOpenGame;
        ticTacToeGame.lifecycle.openGame = ticTacToeOpenGame;
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        let resolveGameMetadata: (response: { ok: boolean; json: () => Promise<{ gameSlug: string }> }) => void = () => {};
        fetchGameMetadataMock.mockReturnValue(new Promise((resolve) => {
            resolveGameMetadata = resolve;
        }));
        window.history.pushState({}, "", "/g/OLDGAME");

        renderWithStore(<App gameEntries={[ravensGame, ticTacToeGame]} />);

        await screen.findByText("Loading...");

        act(() => {
            window.history.pushState({}, "", "/lobby");
            window.dispatchEvent(new PopStateEvent("popstate"));
        });

        await screen.findByRole("heading", { name: "Start Fresh" });
        resolveGameMetadata({
            ok: true,
            json: async () => ({ gameSlug: "tic-tac-toe" })
        });

        await waitFor(() => {
            expect(ticTacToeOpenGame).not.toHaveBeenCalled();
        });
        expect(ravensOpenGame).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe("/lobby");
        expect(screen.queryByRole("heading", { name: "Tic-Tac-Toe game" })).not.toBeInTheDocument();
    });

    test("authenticated users loading /login with a game return target are redirected by replacing the login URL", async () => {
        const replaceStateSpy = vi.spyOn(window.history, "replaceState");
        const ravensOpenGame = vi.fn();
        const ticTacToeOpenGame = vi.fn();
        const ravensGame = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const ticTacToeGame = makeTestGameEntry("tic-tac-toe", "Tic-Tac-Toe", () => undefined);
        ravensGame.lifecycle.openGame = ravensOpenGame;
        ticTacToeGame.lifecycle.openGame = ticTacToeOpenGame;
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        fetchGameMetadataMock.mockResolvedValue({
            ok: true,
            json: async () => ({ gameSlug: "tic-tac-toe" })
        });
        window.history.pushState({}, "", "/login?next=%2Fg%2F9W5RJHQ");
        replaceStateSpy.mockClear();

        renderWithStore(<App gameEntries={[ravensGame, ticTacToeGame]} />);

        await waitFor(() => {
            expect(ticTacToeOpenGame).toHaveBeenCalledWith(expect.anything(), "9W5RJHQ");
        });
        expect(ticTacToeOpenGame).toHaveBeenCalledTimes(1);
        expect(ravensOpenGame).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe("/g/9W5RJHQ");
        expect(replaceStateSpy).toHaveBeenCalledWith({}, "", "/g/9W5RJHQ");
        expect(screen.getByRole("heading", { name: "Tic-Tac-Toe game" })).toBeInTheDocument();
        replaceStateSpy.mockRestore();
    });

    test("unknown game routes return to the lobby without opening the default game", async () => {
        const ravensOpenGame = vi.fn();
        const ravensGame = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        ravensGame.lifecycle.openGame = ravensOpenGame;
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameMetadataMock.mockResolvedValue({
            ok: false,
            status: 404,
            json: async () => ({ message: "Game not found." })
        });
        window.history.pushState({}, "", "/g/MISSING");

        renderWithStore(<App gameEntries={[ravensGame]} />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(window.location.pathname).toBe("/lobby");
        expect(document.title).toBe("Ayazian Games");
        expect(ravensOpenGame).not.toHaveBeenCalled();
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
    });

    test("unauthenticated users loading /ravens-and-dragons/create are redirected to /login and then back after login", async () => {
        const user = userEvent.setup();
        window.history.pushState({}, "", "/ravens-and-dragons/create");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/ravens-and-dragons/create");

        await user.click(screen.getByRole("button", { name: "Continue as Guest" }));
        await waitFor(() => {
            expect(window.location.pathname).toBe("/ravens-and-dragons/create");
        });
        expect(await screen.findByRole("button", { name: "Start Game" })).toBeInTheDocument();
        expect(document.title).toBe("Ayazian Games: Create Ravens and Dragons");
    });

    test("logged in users loading / are redirected to /lobby", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(window.location.pathname).toBe("/lobby");
        expect(document.title).toBe("Ayazian Games");
        expect(screen.getByRole("heading", { name: "Ayazian Games", level: 1 })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
        expect(screen.getByText("Dragon Player")).toBeInTheDocument();
        expect(screen.getByText("© 2026 Johnathon Ayazian")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Lobby" })).not.toBeInTheDocument();
        expect(screen.queryByRole("menuitem", { name: "Profile" })).not.toBeInTheDocument();
    });

    test("logged in users loading /ravens-and-dragons/create can start a game from the draft", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        createGameSessionMock.mockResolvedValue({
            id: "game-101",
            version: 0,
            createdAt: "2026-04-05T00:00:00Z",
            updatedAt: "2026-04-05T00:00:00Z",
            lifecycle: "new",
            canUndo: false,
            undoOwnerSide: null,
            availableRuleConfigurations: [],
            selectedRuleConfigurationId: "free-play",
            selectedStartingSide: "dragons",
            selectedBoardSize: 7,
            explicitCaptures: true,
            snapshot: {
                board: {},
                boardSize: 7,
                specialSquare: "d4",
                phase: "none",
                activeSide: "dragons",
                pendingMove: null,
                turns: [],
                ruleConfigurationId: "free-play",
                positionKeys: []
            },
            gameSlug: "ravens-and-dragons"
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "game-101" }));
        window.history.pushState({}, "", "/ravens-and-dragons/create");
        const { store } = renderWithStore(<App />, {
            preloadedState: {
                createGame: {
                    isActive: true,
                    selectedRuleConfigurationId: "free-play",
                    selectedStartingSide: "dragons",
                    selectedBoardSize: 7,
                    draftBoard: {
                        a1: "dragon"
                    },
                    explicitCaptures: true
                }
            }
        });

        expect(await screen.findByRole("button", { name: "Start Game" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Start Game" })).toBeEnabled();
        await user.click(screen.getByRole("button", { name: "Start Game" }));

        await screen.findByRole("region", { name: "Game information" });
        expect(createGameSessionMock).toHaveBeenCalledWith("ravens-and-dragons", {
            ruleConfigurationId: "free-play",
            startingSide: "dragons",
            boardSize: 7,
            publiclyListed: true,
            explicitCaptures: true,
            board: {
                a1: "dragon"
            }
        });
        expect(store.getState().game.session?.id).toBe("game-101");
        expect(window.location.pathname).toBe("/g/game-101");
    });

    test("create game errors stay on /ravens-and-dragons/create and preserve the draft", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        createGameSessionMock.mockRejectedValue(new Error("Unable to create game."));
        window.history.pushState({}, "", "/ravens-and-dragons/create");
        const { store } = renderWithStore(<App />, {
            preloadedState: {
                createGame: {
                    isActive: true,
                    selectedRuleConfigurationId: "free-play",
                    selectedStartingSide: "dragons",
                    selectedBoardSize: 7,
                    draftBoard: {
                        a1: "dragon"
                    },
                    explicitCaptures: true
                }
            }
        });

        expect(await screen.findByRole("button", { name: "Start Game" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Start Game" }));

        expect(window.location.pathname).toBe("/ravens-and-dragons/create");
        expect(screen.getByText("Unable to create game.")).toBeInTheDocument();
        expect(store.getState().createGame.draftBoard).toMatchObject({
            a1: "dragon"
        });
        expect(store.getState().game.session).toBeNull();
        expect(store.getState().game.isSubmitting).toBe(false);
    });

    test("loading /ravens-and-dragons/create initializes the draft and leaving the route clears it", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/ravens-and-dragons/create");

        const { store } = renderWithStore(<App />);

        await screen.findByRole("button", { name: "Start Game" });
        expect(store.getState().createGame.isActive).toBe(true);

        window.history.pushState({}, "", "/lobby");
        window.dispatchEvent(new PopStateEvent("popstate"));

        await waitFor(() => {
            expect(store.getState().createGame.isActive).toBe(false);
        });
    });

    test("signed out users loading / are redirected to /login with a return target", async () => {
        window.history.pushState({}, "", "/");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/");
    });

    test("opening from the lobby preserves the lobby until the game mounts once at its final URL", async () => {
        const user = userEvent.setup();
        const load = deferredGameLoad();
        const mounts = vi.fn();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        entry.components.PlayScreen = () => {
            useEffect(() => { mounts(window.location.pathname); }, []);
            return <h1>Ready game</h1>;
        };
        entry.lifecycle.openGame = (dispatch, id) => {
            dispatch(gameActions.gameLoadRequested(id));
            return load.promise;
        };
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true, user: createGameView().currentUser
        });
        window.history.pushState({}, "", "/lobby");
        renderWithStore(<App gameEntries={[entry]} />);
        const lobby = await screen.findByRole("heading", { name: "Start Fresh" });
        const menu = screen.getByRole("button", { name: "Menu" });

        await user.type(screen.getByLabelText("Game ID"), "QRVWXC2");
        await user.click(screen.getByRole("button", { name: "Open Game" }));

        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBe(lobby);
        expect(mounts).not.toHaveBeenCalled();
        await act(async () => { load.resolve(true); });
        await screen.findByRole("heading", { name: "Ready game" });
        expect(mounts.mock.calls).toEqual([["/g/QRVWXC2"]]);
        expect(screen.getByRole("button", { name: "Menu" })).toBe(menu);
    });

    test.each(["direct", "history"])("%s game navigation waits for the view before mounting", async (navigation) => {
        const load = deferredGameLoad();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const openGame = vi.fn(() => load.promise);
        entry.lifecycle.openGame = openGame;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", navigation === "direct" ? "/g/QRVWXC2" : "/lobby");
        renderWithStore(<App gameEntries={[entry]} />);
        if (navigation === "history") {
            await screen.findByRole("heading", { name: "Start Fresh" });
            act(() => {
                window.history.pushState({}, "", "/g/QRVWXC2");
                window.dispatchEvent(new PopStateEvent("popstate"));
            });
        }
        await waitFor(() => { expect(openGame).toHaveBeenCalledTimes(1); });
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
        expect(screen.getByText("Loading...")).toBeInTheDocument();
        act(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
        expect(openGame).toHaveBeenCalledTimes(1);

        await act(async () => { load.resolve(true); });
        const game = await screen.findByRole("heading", { name: "Ravens and Dragons game" });
        act(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
        expect(screen.getByRole("heading", { name: "Ravens and Dragons game" })).toBe(game);
        expect(openGame).toHaveBeenCalledTimes(1);
    });

    test.each([false, true])("created game waits for its view; leaving during loading: %s", async (leaveDuringLoad) => {
        const user = userEvent.setup();
        const load = deferredGameLoad();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        entry.components.CreateScreen = ({ onStartGame }) => <button onClick={() => onStartGame()}>Start</button>;
        entry.lifecycle.startGame = async () => "QRVWXC2";
        const openGame = vi.fn(() => load.promise);
        entry.lifecycle.openGame = openGame;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/ravens-and-dragons/create");
        renderWithStore(<App gameEntries={[entry]} />);
        await user.click(await screen.findByRole("button", { name: "Start" }));
        await waitFor(() => { expect(openGame).toHaveBeenCalledTimes(1); });
        expect(screen.getByText("Loading...")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
        if (leaveDuringLoad) {
            await user.click(screen.getByRole("link", { name: "Ayazian Games" }));
            await screen.findByRole("heading", { name: "Start Fresh" });
        }
        await act(async () => { load.resolve(true); });
        if (leaveDuringLoad) {
            expect(window.location.pathname).toBe("/lobby");
            expect(screen.getByRole("heading", { name: "Start Fresh" })).toBeInTheDocument();
        } else {
            expect(window.location.pathname).toBe("/g/QRVWXC2");
            expect(screen.getByRole("heading", { name: "Ravens and Dragons game" })).toBeInTheDocument();
        }
    });

    test("leaving the lobby while opening a game prevents the completed load from navigating", async () => {
        const user = userEvent.setup();
        const load = deferredGameLoad();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const openGame = vi.fn(() => load.promise);
        entry.lifecycle.openGame = openGame;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/lobby");
        renderWithStore(<App gameEntries={[entry]} />);
        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "QRVWXC2");
        await user.click(screen.getByRole("button", { name: "Open Game" }));
        await waitFor(() => { expect(openGame).toHaveBeenCalledTimes(1); });
        await user.click(screen.getByRole("button", { name: "Create Game" }));
        await screen.findByRole("heading", { name: "Ravens and Dragons" });
        await act(async () => { load.resolve(true); });
        expect(window.location.pathname).toBe("/ravens-and-dragons/create");
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
    });

    test.each([
        { error: Object.assign(new Error("Unauthorized"), { status: 401 }), destination: "login" },
        { error: new TypeError("Failed to fetch"), destination: "Server Unavailable" },
        { error: new Error("Game not found"), destination: "Action Error" }
    ])("game-view failure preserves its error destination: $destination", async ({ error, destination }) => {
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        fetchGameViewMock.mockRejectedValue(error);
        window.history.pushState({}, "", "/g/QRVWXC2");
        renderWithStore(<App />);
        if (destination === "login") {
            await screen.findByRole("button", { name: "Continue as Guest" });
            expect(window.location.pathname).toBe("/login");
        } else {
            await screen.findByRole("dialog", { name: destination });
        }
    });

    test("late game data cannot replace the lobby after leaving a loading game route", async () => {
        const load = deferredGameLoad();
        const entry = makeTestGameEntry("ravens-and-dragons", "Ravens and Dragons", () => undefined);
        const openGame = vi.fn(async (dispatch: AppDispatch, id: string) => {
            await load.promise;
            dispatch(gameActions.gameLoadRequested(id));
            return true;
        });
        entry.lifecycle.openGame = openGame;
        fetchAuthSessionMock.mockResolvedValue({ authenticated: true, user: createGameView().currentUser });
        window.history.pushState({}, "", "/g/QRVWXC2");
        renderWithStore(<App gameEntries={[entry]} />);
        await waitFor(() => { expect(openGame).toHaveBeenCalledTimes(1); });
        act(() => {
            window.history.pushState({}, "", "/lobby");
            window.dispatchEvent(new PopStateEvent("popstate"));
        });
        const lobby = await screen.findByRole("heading", { name: "Start Fresh" });
        await act(async () => { load.resolve(true); });
        expect(window.location.pathname).toBe("/lobby");
        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBe(lobby);
        expect(screen.queryByRole("heading", { name: "Ravens and Dragons game" })).not.toBeInTheDocument();
    });

    test("opening a game from /lobby updates the URL", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "QRVWXC2" }));
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "QRVWXC2");
        await user.click(screen.getByRole("button", { name: "Open Game" }));

        await screen.findByRole("region", { name: "Game information" });
        expect(document.title).toBe("Ayazian Games: Ravens and Dragons (QRVWXC2)");
        expect(window.location.pathname).toBe("/g/QRVWXC2");
    });

    test("opening a missing game from the lobby shows feedback without navigating", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameMetadataMock.mockResolvedValue({
            ok: false,
            status: 404,
            json: async () => ({ message: "Game not found." })
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "MISSING");
        await user.click(screen.getByRole("button", { name: "Open Game" }));

        expect(await screen.findByRole("dialog", { name: "Open Game Error" })).toBeInTheDocument();
        expect(screen.getByText('Unable to open game "MISSING".')).toBeInTheDocument();
        expect(window.location.pathname).toBe("/lobby");
        expect(fetchGameViewMock).not.toHaveBeenCalled();
    });

    test("a failed game start shows its error on the create page", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-lunar",
                displayName: "Lunar Player",
                authType: "local"
            }
        });
        const entry = makeTestGameEntry("lunar-base", "Lunar Base", () => undefined);
        entry.components.CreateScreen = ({ onStartGame }) => (
            <section>
                <h1>Create Lunar Base</h1>
                <button type="button" onClick={() => onStartGame()}>Start</button>
            </section>
        );
        entry.lifecycle.startGame = async () => {
            throw new Error("Unable to start Lunar Base right now.");
        };
        window.history.pushState({}, "", "/lunar-base/create");

        renderWithStore(<App gameEntries={[entry]} />);

        await screen.findByRole("heading", { name: "Create Lunar Base" });
        await user.click(screen.getByRole("button", { name: "Start" }));

        expect(await screen.findByRole("dialog", { name: "Start Game Error" })).toBeInTheDocument();
        expect(screen.getByText("Unable to start Lunar Base right now.")).toBeInTheDocument();
        expect(window.location.pathname).toBe("/lunar-base/create");
    });

    test("back to lobby returns the app to /lobby", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Lobby" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/lobby");
        });
        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBeInTheDocument();
    });

    test("header title returns the app to /lobby", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("link", { name: "Ayazian Games" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/lobby");
        });
        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBeInTheDocument();
    });

    test.each([true, false, undefined])("fullscreen button availability follows browser support: %s", async (isSupported) => {
        useFullscreenMock.mockReturnValue({ isSupported });
        window.history.pushState({}, "", "/login");

        renderWithStore(<App />);

        await waitFor(() => expect(fetchAuthSessionMock).toHaveBeenCalled());
        expect(screen.queryByRole("button", { name: "Full screen" }) !== null).toBe(isSupported === true);
    });

    test("game header shows actions in the shared order and hides profile destination buttons only on that page", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        const { container } = renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });

        const heroActions = container.querySelector(".hero-actions");
        expect(heroActions?.children.length).toBe(2);
        expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Menu" }));
        expect(Array.from(screen.getAllByRole("menuitem")).map((element) => element.textContent?.trim())).toEqual([
            "Profile",
            "Lobby",
            "Ravens and Dragons: MPQRVWX",
            "Log Out"
        ]);
    });

    test.each([
        ["/lobby?view=games", "popstate"],
        ["/lobby#games", "hashchange"],
        ["/profile", "popstate"]
    ])(
        "URL changes collapse the menu: %s", async (path, eventType) => {
            const user = userEvent.setup();
            fetchAuthSessionMock.mockResolvedValue({
                authenticated: true,
                user: { id: "guest-1", displayName: "Guest", authType: "guest" }
            });
            window.history.pushState({}, "", "/lobby");
            renderWithStore(<App />);
            await screen.findByRole("heading", { name: "Start Fresh" });
            await user.click(screen.getByRole("button", { name: "Menu" }));
            expect(screen.getByRole("menu")).toBeInTheDocument();
            act(() => {
                window.history.pushState({}, "", path);
                window.dispatchEvent(new Event(eventType));
            });
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        }
    );

    test("spectated games sort among seated games by name and then ID", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: { id: "spectator", displayName: "Spectator", authType: "guest" }
        });
        fetchPlayerGamesMock.mockResolvedValue([
            { gameId: "ZZZZZZZ", gameSlug: "gin-rummy", gameName: "Gin Rummy", isCurrentUserTurn: false },
            { gameId: "AAAAAAA", gameSlug: "ravens-and-dragons", gameName: "Ravens and Dragons", isCurrentUserTurn: false },
            { gameId: "ZZZZZZZ2", gameSlug: "ravens-and-dragons", gameName: "Ravens and Dragons", isCurrentUserTurn: true },
            { gameId: "AAAAAAA2", gameSlug: "tic-tac-toe", gameName: "Tic-Tac-Toe", isCurrentUserTurn: false }
        ]);
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");
        renderWithStore(<App />);
        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        expect(screen.getAllByRole("menuitem")
            .map((item) => item.textContent?.trim())
            .filter((label) => label?.includes(":"))).toEqual([
            "Gin Rummy: ZZZZZZZ",
            "Ravens and Dragons: AAAAAAA",
            "Ravens and Dragons: MPQRVWX",
            "YourTurnRavens and Dragons: ZZZZZZZ2",
            "Tic-Tac-Toe: AAAAAAA2"
        ]);
    });

    test("copying a spectator game uses its menu label and leaves the menu open", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText");
        vi.stubGlobal("ClipboardItem", undefined);
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: { id: "spectator", displayName: "Spectator", authType: "guest" }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");
        renderWithStore(<App />);
        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("button", { name: "Copy link to Ravens and Dragons: MPQRVWX" }));
        expect(writeText).toHaveBeenCalledWith(
            `Ravens and Dragons: MPQRVWX (${window.location.origin}/g/MPQRVWX)`
        );
        expect(screen.getByRole("menu")).toBeInTheDocument();
        expect(window.location.pathname).toBe("/g/MPQRVWX");
    });

    test("user menu closes when clicking the trigger again or clicking outside", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        const trigger = screen.getByRole("button", { name: "Menu" });

        await user.click(trigger);
        expect(screen.getByRole("menuitem", { name: "Lobby" })).toBeInTheDocument();
        await user.click(trigger);
        expect(screen.queryByRole("menuitem", { name: "Lobby" })).not.toBeInTheDocument();

        await user.click(trigger);
        expect(screen.getByRole("menuitem", { name: "Lobby" })).toBeInTheDocument();
        await user.click(document.body);
        expect(screen.queryByRole("menuitem", { name: "Lobby" })).not.toBeInTheDocument();
    });

    test("user menu lists active seated games with turn badges and bolds the current game", async () => {
        const user = userEvent.setup();
        let streamUpdate: ((games: unknown[]) => void) | null = null;
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchPlayerGamesMock.mockResolvedValue([
            {
                gameId: "AAAAAAA",
                gameSlug: "ravens-and-dragons",
                gameName: "Ravens and Dragons",
                isCurrentUserTurn: true
            },
            {
                gameId: "MPQRVWX",
                gameSlug: "ravens-and-dragons",
                gameName: "Ravens and Dragons",
                isCurrentUserTurn: false
            }
        ]);
        openPlayerGamesStreamMock.mockImplementation((onUpdate: (games: unknown[]) => void) => {
            streamUpdate = onUpdate;
            return () => undefined;
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        const { container } = renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });
        expect(screen.getByRole("button", { name: "Menu" }).querySelector(".turn-count-badge")?.textContent).toBe("1");

        act(() => {
            streamUpdate?.([
                {
                    gameId: "AAAAAAA",
                    gameSlug: "ravens-and-dragons",
                    gameName: "Ravens and Dragons",
                    isCurrentUserTurn: false
                },
                {
                    gameId: "MPQRVWX",
                    gameSlug: "ravens-and-dragons",
                    gameName: "Ravens and Dragons",
                    isCurrentUserTurn: true
                }
            ]);
        });
        expect(screen.getByRole("button", { name: "Menu" }).querySelector(".turn-count-badge")?.textContent).toBe("1");

        await user.click(screen.getByRole("button", { name: "Menu" }));

        const currentGameLink = screen.getByRole("menuitem", { name: /MPQRVWX/ });
        expect(currentGameLink).toHaveClass("is-current-page");
        expect(currentGameLink.tagName).toBe("SPAN");
        expect(screen.getByRole("menuitem", { name: /^Your\s*Turn\s*Ravens and Dragons: MPQRVWX$/ })).toBeInTheDocument();
        expect(container.querySelector(".your-turn-badge")?.textContent).toBe("YourTurn");
    });

    test("switching games from the user menu remounts the active game screen", async () => {
        const user = userEvent.setup();
        const statefulGame = makeTestGameEntry("stateful-game", "Stateful Game", () => undefined);
        statefulGame.components.PlayScreen = () => {
            const [initialPath] = useState(window.location.pathname);
            return <h1>{`Stateful game at ${initialPath}`}</h1>;
        };
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchPlayerGamesMock.mockResolvedValue([
            {
                gameId: "OLDGAME",
                gameSlug: "stateful-game",
                gameName: "Stateful Game",
                isCurrentUserTurn: false
            },
            {
                gameId: "NEWGAME",
                gameSlug: "stateful-game",
                gameName: "Stateful Game",
                isCurrentUserTurn: false
            }
        ]);
        fetchGameMetadataMock.mockResolvedValue({
            ok: true,
            json: async () => ({ gameSlug: "stateful-game" })
        });
        window.history.pushState({}, "", "/g/OLDGAME");

        renderWithStore(<App gameEntries={[statefulGame]} />);

        await screen.findByRole("heading", { name: "Stateful game at /g/OLDGAME" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Stateful Game: NEWGAME" }));

        await screen.findByRole("heading", { name: "Stateful game at /g/NEWGAME" });
    });

    test("player game stream stays open when metadata refresh replaces the same current user object", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        const closeStream = vi.fn();
        openPlayerGamesStreamMock.mockReturnValue(closeStream);
        window.history.pushState({}, "", "/lobby");

        const { store } = renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(openPlayerGamesStreamMock).toHaveBeenCalledTimes(1);

        act(() => {
            store.dispatch(
                authActions.authSessionSet({
                    authenticated: true,
                    user: {
                        id: "guest-1",
                        displayName: "Guest 1",
                        authType: "guest"
                    },
                    oauthProviders: []
                })
            );
        });

        expect(closeStream).not.toHaveBeenCalled();
        expect(openPlayerGamesStreamMock).toHaveBeenCalledTimes(1);
    });

    test("player game stream errors show server unavailable without pinging auth again", async () => {
        let streamError: (() => void) | null = null;
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        openPlayerGamesStreamMock.mockImplementation((_onUpdate: (games: unknown[]) => void, onError: () => void) => {
            streamError = onError;
            return () => undefined;
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(fetchAuthSessionMock).toHaveBeenCalledTimes(1);

        act(() => {
            streamError?.();
        });

        expect(fetchAuthSessionMock).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("dialog", { name: "Server Unavailable" })).toBeInTheDocument();
    });

    test("player game stream is not opened when the initial menu game load cannot reach the server", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        fetchPlayerGamesMock.mockRejectedValue(new TypeError("Failed to fetch"));
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await waitFor(() => {
            expect(screen.getByRole("dialog", { name: "Server Unavailable" })).toBeInTheDocument();
        });
        expect(openPlayerGamesStreamMock).not.toHaveBeenCalled();
    });

    test("lobby menu navigation rechecks auth and redirects to login when the session expired", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock
            .mockResolvedValueOnce({
                authenticated: true,
                user: {
                    id: "guest-1",
                    displayName: "Guest 1",
                    authType: "guest"
                }
            })
            .mockResolvedValueOnce({
                authenticated: false,
                user: null,
                oauthProviders: []
            });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Lobby" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/login");
        });
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/lobby");
    });

    test("public game list 401 redirects to login instead of showing an empty lobby", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        fetchGameMetadataMock.mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({ message: "Unauthorized." })
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await waitFor(() => {
            expect(window.location.pathname).toBe("/login");
        });
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/lobby");
    });

    test("loading /lobby while signed out redirects to /login with a return target", async () => {
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/lobby");
    });

    test("header title is not a lobby link on the login screen", async () => {
        window.history.pushState({}, "", "/login");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(screen.getByRole("heading", { name: "Ayazian Games", level: 1 })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Ayazian Games" })).not.toBeInTheDocument();
    });

    test("loading /profile while signed out redirects to /login with a return target", async () => {
        window.history.pushState({}, "", "/profile");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Continue as Guest" });
        expect(window.location.pathname).toBe("/login");
        expect(new URLSearchParams(window.location.search).get("next")).toBe("/profile");
    });

    test("logging out from a game route returns the app to the login screen", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "MPQRVWX" }));
        window.history.pushState({}, "", "/g/MPQRVWX");

        renderWithStore(<App />);

        await screen.findByRole("region", { name: "Game information" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Log Out" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/login");
        });
        expect(window.location.search).toBe("");
    });

    test("local users can open the profile page from the header", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Menu" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Profile" }));

        expect(window.location.pathname).toBe("/profile");
        expect(await screen.findByRole("heading", { name: "Profile" })).toBeInTheDocument();
        expect(fetchLocalProfileMock).toHaveBeenCalled();
        expect(screen.queryByRole("menuitem", { name: "Profile" })).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Menu" }));
        expect(screen.getByRole("menuitem", { name: "Profile" }).tagName).toBe("SPAN");
        expect(screen.getByRole("menuitem", { name: "Lobby" })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: "Log Out" })).toBeInTheDocument();
    });

    test("oauth users can open the profile page from the header", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "google-player",
                displayName: "Google Player",
                authType: "oauth"
            }
        });
        fetchLocalProfileMock.mockResolvedValue({
            id: "google-player",
            username: null,
            displayName: "Google Player",
            authType: "oauth"
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("button", { name: "Menu" });
        await user.click(screen.getByRole("button", { name: "Menu" }));
        await user.click(screen.getByRole("menuitem", { name: "Profile" }));

        expect(window.location.pathname).toBe("/profile");
        expect(await screen.findByRole("heading", { name: "Profile" })).toBeInTheDocument();
        expect(fetchLocalProfileMock).toHaveBeenCalled();
    });

    test("guest users do not see the profile button", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "guest-1",
                displayName: "Guest 1",
                authType: "guest"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(screen.queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();
    });

    test("loading /profile as a local user opens the profile page", async () => {
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/profile");

        renderWithStore(<App />);

        expect(await screen.findByRole("heading", { name: "Profile" })).toBeInTheDocument();
        expect(document.title).toBe("Ayazian Games: Profile");
        expect(fetchLocalProfileMock).toHaveBeenCalled();
    });

    test("clicking Create Game from the lobby updates the URL to /ravens-and-dragons/create", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(screen.getByRole("combobox", { name: "Game" })).toBeVisible();
        expect(screen.getByRole("option", { name: "Ravens and Dragons" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Tic-Tac-Toe" })).toBeInTheDocument();
        expect(screen.getByLabelText("Game")).toHaveValue("ravens-and-dragons");
        await user.click(screen.getByRole("button", { name: "Create Game" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/ravens-and-dragons/create");
        });
        expect(await screen.findByRole("button", { name: "Start Game" })).toBeInTheDocument();
    });

    test("selecting Tic-Tac-Toe from the lobby opens the Tic-Tac-Toe create route", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.selectOptions(screen.getByLabelText("Game"), "tic-tac-toe");
        await user.click(screen.getByRole("button", { name: "Create Game" }));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/tic-tac-toe/create");
        });
        expect(document.title).toBe("Ayazian Games: Create Tic-Tac-Toe");
        expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    });

    test("selecting a game with a different session lifecycle keeps the lobby mounted", async () => {
        const user = userEvent.setup();
        const statefulGame = makeTestGameEntry("stateful-game", "Stateful Game", () => {
            useState(0);
        });
        const noHookGame = makeTestGameEntry("no-hook-game", "No Hook Game", () => undefined);
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App gameEntries={[statefulGame, noHookGame]} />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        expect(screen.getByLabelText("Game")).toHaveValue("stateful-game");
        await user.selectOptions(screen.getByLabelText("Game"), "no-hook-game");

        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBeInTheDocument();
        expect(screen.getByLabelText("Game")).toHaveValue("no-hook-game");
        expect(screen.getByRole("button", { name: "Create Game" })).toBeEnabled();
    });

    test("browser back from a lobby-opened game returns to /lobby", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "QRVWXC2" }));
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "QRVWXC2");
        await user.click(screen.getByRole("button", { name: "Open Game" }));

        await screen.findByRole("region", { name: "Game information" });

        window.history.back();
        window.dispatchEvent(new PopStateEvent("popstate"));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/lobby");
        });
        expect(screen.getByRole("heading", { name: "Start Fresh" })).toBeInTheDocument();
    });

    test("browser forward after returning to the lobby reopens the game route", async () => {
        const user = userEvent.setup();
        fetchAuthSessionMock.mockResolvedValue({
            authenticated: true,
            user: {
                id: "player-dragons",
                displayName: "Dragon Player",
                authType: "local"
            }
        });
        fetchGameViewMock.mockResolvedValue(createGameView({ id: "QRVWXC2" }));
        window.history.pushState({}, "", "/lobby");

        renderWithStore(<App />);

        await screen.findByRole("heading", { name: "Start Fresh" });
        await user.type(screen.getByLabelText("Game ID"), "QRVWXC2");
        await user.click(screen.getByRole("button", { name: "Open Game" }));
        await screen.findByRole("region", { name: "Game information" });

        window.history.back();
        window.dispatchEvent(new PopStateEvent("popstate"));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/lobby");
        });

        window.history.forward();
        window.dispatchEvent(new PopStateEvent("popstate"));

        await waitFor(() => {
            expect(window.location.pathname).toBe("/g/QRVWXC2");
        });
        expect(fetchGameViewMock).toHaveBeenLastCalledWith("QRVWXC2");
    });
});
