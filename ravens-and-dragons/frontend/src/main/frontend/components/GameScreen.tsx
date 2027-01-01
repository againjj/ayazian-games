import { declinedCaptureMessage, pendingResponseMessage, pendingResponseTitle } from "../capture-copy.js";
import { getBoardDimension } from "../board-geometry.js";
import { useRavensAndDragonsDispatch, useRavensAndDragonsSelector } from "../frontend-state.js";
import {
    selectCurrentRuleConfiguration,
    selectDeclinePopup,
    selectFeedbackMessage,
    selectPendingResponsePopup,
    selectSnapshot,
    selectStatusText
} from "../features/game/gameSelectors.js";
import { gameActions } from "../features/game/gameSlice.js";
import { uiActions } from "../features/ui/uiSlice.js";
import {
    assignPlayerSeat,
    assignBotOpponent,
    claimSide,
    undoMove,
    endGame,
    completeTurn
} from "../features/game/gameThunks.js";
import { Board } from "./Board.js";
import { ControlsPanel } from "./ControlsPanel.js";
import { MoveList } from "./MoveList.js";
import { SeatPanel } from "./SeatPanel.js";
import { RavensLayout } from "./RavensLayout.js";
import { StatusBanner } from "./StatusBanner.js";

export const GameScreen = () => {
    const dispatch = useRavensAndDragonsDispatch();
    const currentRuleConfiguration = useRavensAndDragonsSelector(selectCurrentRuleConfiguration);
    const feedbackMessage = useRavensAndDragonsSelector(selectFeedbackMessage);
    const snapshot = useRavensAndDragonsSelector(selectSnapshot);
    const statusText = useRavensAndDragonsSelector(selectStatusText);
    const pendingResponsePopup = useRavensAndDragonsSelector(selectPendingResponsePopup);
    const declinePopup = useRavensAndDragonsSelector(selectDeclinePopup);
    const sessionVersion = useRavensAndDragonsSelector((state) => state.game.session?.version ?? null);
    const pendingCaptureCount = snapshot?.pendingMove?.capturedSquares?.length ?? 0;
    const declinedMove = [...(snapshot?.turns ?? [])].reverse().find((turn) => turn.captureResponse === "declined");
    const declinedCaptureCount = declinedMove?.capturedSquares?.length ?? 0;
    const dialogTitle = feedbackMessage ? "Action Error" : pendingResponsePopup
        ? pendingResponseTitle(pendingCaptureCount)
        : "Capture declined";
    const dialogMessage = feedbackMessage ?? (pendingResponsePopup
        ? pendingResponseMessage(pendingCaptureCount)
        : declinedCaptureMessage(declinedCaptureCount));

    const dismissDialog = () => {
        if (feedbackMessage) {
            dispatch(gameActions.feedbackMessageSet(null));
        } else if (sessionVersion != null && pendingResponsePopup) {
            dispatch(uiActions.pendingResponseDismissed(sessionVersion));
        } else if (sessionVersion != null && declinePopup) {
            dispatch(uiActions.declineDismissed(sessionVersion));
        }
    };

    return (
        <RavensLayout
            mode="play"
            boardDimension={getBoardDimension(snapshot)}
            board={
                <Board />
            }
            sidePanel={
                <>
                    <div className="turn-toolbar">
                        <StatusBanner text={statusText} />
                        <ControlsPanel
                            onCompleteTurn={() => { void dispatch(completeTurn()); }}
                            onUndo={() => { void dispatch(undoMove()); }}
                            onEndGame={() => { void dispatch(endGame()); }}
                        />
                    </div>
                    <SeatPanel
                        onAssignBotOpponent={(botId) => {
                            void dispatch(assignBotOpponent(botId));
                        }}
                        onAssignPlayerSeat={(side, playerUserId) => {
                            void dispatch(assignPlayerSeat(side, playerUserId));
                        }}
                        onClaimDragons={() => {
                            void dispatch(claimSide("dragons"));
                        }}
                        onClaimRavens={() => {
                            void dispatch(claimSide("ravens"));
                        }}
                    />
                    <MoveList />
                </>
            }
            ruleSections={currentRuleConfiguration?.descriptionSections ?? []}
        >
            {feedbackMessage || pendingResponsePopup || declinePopup ? (
                <div
                    className="modal-backdrop"
                    role="presentation"
                >
                    <section className="panel modal-dialog" role="dialog" aria-modal="true" aria-labelledby="game-feedback-title">
                        <h2 id="game-feedback-title">{dialogTitle}</h2>
                        <p>{dialogMessage}</p>
                        <button
                            type="button"
                            onClick={dismissDialog}
                        >
                            OK
                        </button>
                    </section>
                </div>
            ) : null}
        </RavensLayout>
    );
};
