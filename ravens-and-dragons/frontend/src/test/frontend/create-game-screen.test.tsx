import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { createAppStore } from "../../../../../app/frontend/src/main/frontend/app/store.js";
import { CreateGameScreen } from "../../main/frontend/components/CreateGameScreen.js";
import { GameSetupControls } from "../../main/frontend/components/GameSetupControls.js";
import { createGameDraftActions } from "../../main/frontend/features/game/createGameSlice.js";
import { renderWithStore } from "./test-utils.js";

vi.mock("../../main/frontend/hooks/useBoardSizing.js", () => ({
    useBoardSizing: () => undefined
}));

describe("CreateGameScreen", () => {
    test("switches board artwork with the selected play style", async () => {
        const user = userEvent.setup();
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());
        const { container } = renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });

        await user.selectOptions(screen.getByLabelText("Play Style"), "sherwood-rules");
        expect(container.querySelector(".board-area")).toHaveAttribute("data-board-appearance", "standard");
        expect(screen.getAllByRole("img", { name: "raven" })).toHaveLength(8);
        expect(screen.getAllByRole("img", { name: "dragon" })).toHaveLength(4);
        expect(screen.getAllByRole("img", { name: "gold" })).toHaveLength(1);

        for (const style of ["sherwood-x-9", "free-play"]) {
            await user.selectOptions(screen.getByLabelText("Play Style"), style);
            expect(container.querySelector(".board-area")).toHaveAttribute("data-board-appearance", "classic");
            expect(screen.queryByRole("img", { name: "gold" })).toBeNull();
        }
    });

    test("shows the draft board, configuration controls, and rules panel", () => {
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());

        const { container } = renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });

        expect(container.querySelector(".create-feedback")).toBeEmptyDOMElement();
        expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
        expect(screen.queryByRole("heading", { name: "Create Game", level: 2 })).toBeNull();
        expect(screen.queryByRole("heading", { name: "Game configuration" })).toBeNull();
        const configuration = screen.getByRole("combobox", { name: "Play Style" });
        expect(screen.getByLabelText("7 by 7 game board").compareDocumentPosition(configuration)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Rules" })).toBeInTheDocument();
        expect(screen.getByText("Place the pieces before starting the game.")).toBeInTheDocument();
        expect(screen.getByLabelText("Play Style")).toHaveValue("free-play");
        expect(screen.getByText("Free Play", { selector: ".select-value" })).toHaveAttribute("aria-hidden", "true");
        expect(screen.getByLabelText("Board Size")).toHaveValue("7");
        expect(
            screen
                .getAllByRole("option")
                .filter((option) => option.parentElement === screen.getByLabelText("Board Size"))
                .map((option) => option.textContent)
        ).toEqual(["5x5", "7x7", "9x9", "11x11"]);
        expect(screen.getByLabelText("Starting Side")).toHaveValue("ravens");
        expect(screen.getByText("Ravens", { selector: ".select-value" })).toBeInTheDocument();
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

    test("shares the selected board dimension with the surrounding layout", async () => {
        const user = userEvent.setup();
        const store = createAppStore();
        store.dispatch(createGameDraftActions.createModeEntered());
        const { container } = renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });
        for (const dimension of [5, 7, 9, 11]) {
            await user.selectOptions(screen.getByLabelText("Board Size"), String(dimension));
            expect((container.querySelector(".game-layout") as HTMLElement).style.getPropertyValue("--board-dimension"))
                .toBe(String(dimension));
            expect(screen.getByLabelText(`${dimension} by ${dimension} game board`)).toBeInTheDocument();
        }
    });

    test("keeps creation feedback visible when there is a message", () => {
        const store = createAppStore({ game: { feedbackMessage: "Unable to create game." } });
        const { container } = renderWithStore(<CreateGameScreen gameName="Ravens and Dragons" />, { store });
        expect(container.querySelector(".create-feedback")).toHaveTextContent("Unable to create game.");
    });

    test("keeps an unavailable configuration readable while controls are disabled", () => {
        renderWithStore(<GameSetupControls
            availableRuleConfigurations={[]}
            selectedRuleConfigurationId="unavailable-style"
            selectedStartingSide="ravens"
            selectedBoardSize={7}
            isDisabled={true}
            onSelectRuleConfiguration={vi.fn()}
            onSelectStartingSide={vi.fn()}
            onSelectBoardSize={vi.fn()}
            publiclyListed={true}
            onPubliclyListedChange={vi.fn()}
            explicitCaptures={true}
            onExplicitCapturesChange={vi.fn()}
        />);
        expect(screen.getByText("unavailable-style", { selector: ".select-value" })).toBeInTheDocument();
        expect(screen.getByLabelText("Play Style")).toBeDisabled();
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

        await user.selectOptions(screen.getByLabelText("Starting Side"), "dragons");
        expect(screen.getByText("Dragons", { selector: ".select-value" })).toBeInTheDocument();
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
        expect(screen.getByText("Sherwood Rules", { selector: ".select-value" })).toBeInTheDocument();
        expect(screen.queryByLabelText("Board Size")).toBeNull();
        expect(screen.queryByLabelText("Starting Side")).toBeNull();
        expect(screen.getByLabelText("Explicit captures")).toBeChecked();
        expect(screen.getByRole("button", { name: "About explicit captures" }))
            .toHaveAttribute("aria-describedby", "explicit-captures-tooltip");
        expect(screen.getByRole("tooltip").textContent?.trim())
            .toBe("Players choose which pieces to capture, and self-capturing moves are allowed.");
        expect(screen.getByText("Ravens are trying to steal the dragons' gold! The dragons need to hide it in a corner to protect it.")).toBeInTheDocument();
        expect(screen.queryByText("Place the pieces before starting the game.")).toBeNull();
        expect(within(screen.getByRole("button", { name: "Square d4" }))
            .getByRole("img", { name: "gold" })).toBeInTheDocument();
    });
});
