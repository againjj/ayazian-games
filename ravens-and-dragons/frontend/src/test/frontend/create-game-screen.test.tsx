import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { createAppStore } from "../../../../../app/frontend/src/main/frontend/app/store.js";
import { CreateGameScreen } from "../../main/frontend/components/CreateGameScreen.js";
import { createGameDraftActions } from "../../main/frontend/features/game/createGameSlice.js";
import { renderWithStore } from "./test-utils.js";

vi.mock("../../main/frontend/hooks/useBoardSizing.js", () => ({
    useBoardSizing: () => undefined
}));

describe("CreateGameScreen", () => {
    test("shows the draft board, configuration controls, and rules panel", () => {
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());

        renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });

        expect(screen.getByRole("heading", { name: "Create game: Ravens and Dragons", level: 1 })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Create Game", level: 2 })).toBeNull();
        expect(screen.getByRole("heading", { name: "Configuration" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Rules" })).toBeInTheDocument();
        expect(screen.getByText("Place the pieces before starting the game.")).toBeInTheDocument();
        expect(screen.getByLabelText("Play Style")).toHaveValue("free-play");
        expect(screen.getByLabelText("Board Size")).toHaveValue("7");
        expect(
            screen
                .getAllByRole("option")
                .filter((option) => option.parentElement === screen.getByLabelText("Board Size"))
                .map((option) => option.textContent)
        ).toEqual(["5x5", "7x7", "9x9", "11x11"]);
        expect(screen.getByLabelText("Starting Side")).toHaveValue("ravens");
        expect(screen.getByLabelText("Publicly list game")).toBeChecked();
        expect(screen.queryByLabelText("Explicit captures")).toBeNull();
        expect(
            screen
                .getAllByRole("option")
                .filter((option) => option.parentElement === screen.getByLabelText("Starting Side"))
                .map((option) => option.textContent)
        ).toEqual(["Ravens", "Dragons"]);
        expect(screen.getByRole("button", { name: "Start Game" })).toBeDisabled();
    });

    test("passes the public listing choice when starting the game", async () => {
        const user = userEvent.setup();
        const store = createAppStore({
            createGame: {
                isActive: true,
                selectedRuleConfigurationId: "free-play",
                selectedStartingSide: "ravens",
                selectedBoardSize: 7,
                draftBoard: {
                    a1: "dragon"
                },
                explicitCaptures: true
            }
        });
        const onStartGame = vi.fn();

        renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" onStartGame={onStartGame} />, { store });

        await user.click(screen.getByLabelText("Publicly list game"));
        await user.click(screen.getByRole("button", { name: "Start Game" }));

        expect(onStartGame).toHaveBeenCalledWith(false);
    });

    test("keeps the board editable in free play and swaps to preset rules when selected", async () => {
        const user = userEvent.setup();
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());

        renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });

        await user.click(screen.getByRole("button", { name: "Square a1" }));
        expect(store.getState().createGame.draftBoard).toMatchObject({
            a1: "raven"
        });

        await user.selectOptions(screen.getByLabelText("Play Style"), "sherwood-rules");

        expect(screen.getByLabelText("Play Style")).toHaveValue("sherwood-rules");
        expect(screen.queryByLabelText("Board Size")).toBeNull();
        expect(screen.queryByLabelText("Starting Side")).toBeNull();
        expect(screen.getByLabelText("Explicit captures")).toBeChecked();
        expect(screen.getByText("Ravens are trying to steal the dragons' gold! The dragons need to hide it in a corner to protect it.")).toBeInTheDocument();
        expect(screen.queryByText("Place the pieces before starting the game.")).toBeNull();
        expect(screen.getByRole("button", { name: "Square d4" })).toHaveTextContent("G");
    });
});
