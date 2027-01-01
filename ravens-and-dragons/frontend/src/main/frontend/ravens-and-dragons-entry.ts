import { CreateGameScreen } from "./components/CreateGameScreen.js";
import { GameScreen } from "./components/GameScreen.js";
import { createGameDraftActions } from "./features/game/createGameSlice.js";
import { createGame, openGame, returnToLobby } from "./features/game/gameThunks.js";
import { useGameSession } from "./features/game/useGameSession.js";
import type { GameEntry } from "@ayaziangames/platform-frontend/game-entry";
import type { RavensAndDragonsDispatch } from "./frontend-state.js";

export const ravensAndDragonsGameEntry: GameEntry<RavensAndDragonsDispatch> = {
    identity: {
        slug: "ravens-and-dragons",
        displayName: "Ravens and Dragons"
    },
    components: {
        CreateScreen: CreateGameScreen,
        PlayScreen: GameScreen
    },
    lifecycle: {
        useSession: useGameSession,
        startGame: (dispatch, gameSlug, options) => dispatch(createGame(gameSlug, options)),
        openGame: (dispatch, gameId) => {
            return dispatch(openGame(gameId));
        },
        returnToLobby: (dispatch) => {
            dispatch(returnToLobby());
        },
        enterCreateMode: (dispatch) => {
            dispatch(createGameDraftActions.createModeEntered());
        },
        clearCreateMode: (dispatch) => {
            dispatch(createGameDraftActions.createModeCleared());
        }
    }
};
