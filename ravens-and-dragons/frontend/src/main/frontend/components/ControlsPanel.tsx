import { useRavensAndDragonsSelector } from "../frontend-state.js";
import {
    selectCanCompleteTurn,
    selectCanViewerAct,
    selectCanViewerUndo,
    selectIsSubmitting,
    selectSelectedResponseCaptures,
    selectShowEndGame
} from "../features/game/gameSelectors.js";

interface ControlsPanelProps {
    onCompleteTurn: () => void;
    onUndo: () => void;
    onEndGame: () => void;
}

export const ControlsPanel = ({ onCompleteTurn, onUndo, onEndGame }: ControlsPanelProps) => {
    const canCompleteTurn = useRavensAndDragonsSelector(selectCanCompleteTurn);
    const canUndo = useRavensAndDragonsSelector(selectCanViewerUndo);
    const isSubmitting = useRavensAndDragonsSelector(selectIsSubmitting);
    const showEndGame = useRavensAndDragonsSelector(selectShowEndGame);
    const canViewerAct = useRavensAndDragonsSelector(selectCanViewerAct);
    const responseCaptures = useRavensAndDragonsSelector(selectSelectedResponseCaptures);

    return (
        <div className="game-actions">
            <button id="end-turn-button" type="button" disabled={!canCompleteTurn} onClick={onCompleteTurn}>
                {responseCaptures.length > 0 ? "Capture" : "End Turn"}
            </button>
            <button id="undo-button" type="button" disabled={isSubmitting || !canUndo} onClick={onUndo}>
                Undo
            </button>
            {showEndGame ? (
                <button id="end-game-button" type="button" disabled={isSubmitting || !canViewerAct} onClick={onEndGame}>
                    End Game
                </button>
            ) : null}
        </div>
    );
};
