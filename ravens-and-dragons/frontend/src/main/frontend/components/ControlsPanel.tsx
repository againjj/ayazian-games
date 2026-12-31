import { useRavensAndDragonsSelector } from "../frontend-state.js";
import { selectCanCompleteTurn, selectCanViewerUndo, selectIsSubmitting } from "../features/game/gameSelectors.js";

interface ControlsPanelProps {
    onCompleteTurn: () => void;
    onUndo: () => void;
}

export const ControlsPanel = ({ onCompleteTurn, onUndo }: ControlsPanelProps) => {
    const canCompleteTurn = useRavensAndDragonsSelector(selectCanCompleteTurn);
    const canUndo = useRavensAndDragonsSelector(selectCanViewerUndo);
    const isSubmitting = useRavensAndDragonsSelector(selectIsSubmitting);

    return (
        <div className="game-actions">
            <button id="end-turn-button" type="button" disabled={!canCompleteTurn} onClick={onCompleteTurn}>
                End Turn
            </button>
            <button id="undo-button" type="button" disabled={isSubmitting || !canUndo} onClick={onUndo}>
                Undo
            </button>
        </div>
    );
};
