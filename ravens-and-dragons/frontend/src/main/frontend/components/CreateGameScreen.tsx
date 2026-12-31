import { useState } from "react";
import type { GameStartOptions } from "@ayaziangames/platform-frontend/game-entry";

import { getBoardDimension } from "../board-geometry.js";
import { useRavensAndDragonsDispatch, useRavensAndDragonsSelector } from "../frontend-state.js";
import { BoardView } from "./Board.js";
import { GameSetupControls } from "./GameSetupControls.js";
import { RavensLayout } from "./RavensLayout.js";
import {
    selectCreateGameAvailableRuleConfigurations,
    selectCreateGameCanEditBoard,
    selectCreateGameCurrentRuleConfiguration,
    selectCreateGameSelectedBoardSize,
    selectCreateGameSelectedRuleConfigurationId,
    selectCreateGameSelectedStartingSide,
    selectCreateGameSnapshot
} from "../features/game/createGameSelectors.js";
import { createGameDraftActions } from "../features/game/createGameSlice.js";
import { selectFeedbackMessage, selectIsSubmitting } from "../features/game/gameSelectors.js";

interface CreateGameScreenProps {
    gameName: string;
    onStartGame?: (options?: GameStartOptions | boolean) => void | Promise<void>;
}

export const CreateGameScreen = ({ onStartGame }: CreateGameScreenProps) => {
    const dispatch = useRavensAndDragonsDispatch();
    const feedbackMessage = useRavensAndDragonsSelector(selectFeedbackMessage);
    const isSubmitting = useRavensAndDragonsSelector(selectIsSubmitting);
    const currentRuleConfiguration = useRavensAndDragonsSelector(selectCreateGameCurrentRuleConfiguration);
    const availableRuleConfigurations = useRavensAndDragonsSelector(selectCreateGameAvailableRuleConfigurations);
    const selectedRuleConfigurationId = useRavensAndDragonsSelector(selectCreateGameSelectedRuleConfigurationId);
    const selectedStartingSide = useRavensAndDragonsSelector(selectCreateGameSelectedStartingSide);
    const selectedBoardSize = useRavensAndDragonsSelector(selectCreateGameSelectedBoardSize);
    const snapshot = useRavensAndDragonsSelector(selectCreateGameSnapshot);
    const canEditBoard = useRavensAndDragonsSelector(selectCreateGameCanEditBoard);
    const explicitCaptures = useRavensAndDragonsSelector((state) => state.createGame.explicitCaptures);
    const [publiclyListed, setPubliclyListed] = useState(true);

    return (
        <RavensLayout
            mode="create"
            boardDimension={getBoardDimension(snapshot)}
            board={
                <BoardView
                    snapshot={snapshot}
                    selectedSquare={null}
                    canViewerAct={canEditBoard}
                    capturableSquares={[]}
                    targetableSquares={[]}
                    onCycleSetupSquare={(square) => {
                        void dispatch(createGameDraftActions.setupSquareCycled(square));
                    }}
                />
            }
            sidePanel={
                <>
                    <div className="page-header-copy">
                        <h2>Game configuration</h2>
                    </div>
                    <GameSetupControls
                        availableRuleConfigurations={availableRuleConfigurations}
                        selectedRuleConfigurationId={selectedRuleConfigurationId}
                        selectedStartingSide={selectedStartingSide}
                        selectedBoardSize={selectedBoardSize}
                        isDisabled={isSubmitting}
                        onSelectRuleConfiguration={(ruleConfigurationId) => {
                            void dispatch(createGameDraftActions.ruleConfigurationSelected(ruleConfigurationId));
                        }}
                        onSelectStartingSide={(side) => {
                            dispatch(createGameDraftActions.startingSideSelected(side));
                        }}
                        onSelectBoardSize={(boardSize) => {
                            dispatch(createGameDraftActions.boardSizeSelected(boardSize));
                        }}
                        startGameHint={
                            selectedRuleConfigurationId === "free-play" ? (
                                <p className="create-draft-note">Place the pieces before starting the game.</p>
                            ) : null
                        }
                        publiclyListed={publiclyListed}
                        onPubliclyListedChange={setPubliclyListed}
                        explicitCaptures={explicitCaptures}
                        onExplicitCapturesChange={(value) => {
                            dispatch(createGameDraftActions.explicitCapturesSet(value));
                        }}
                        onStartGame={onStartGame ? () => onStartGame(publiclyListed) : undefined}
                    />
                    <p className="create-feedback" aria-live="polite">
                        {feedbackMessage}
                    </p>
                </>
            }
            ruleSections={currentRuleConfiguration?.descriptionSections ?? []}
        />
    );
};
