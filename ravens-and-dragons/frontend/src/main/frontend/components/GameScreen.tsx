import { useRef, type CSSProperties } from "react";

import { getBoardDimension, getColumnLetters } from "../board-geometry.js";
import { declinedCaptureMessage, pendingResponseMessage, pendingResponseTitle } from "../capture-copy.js";
import { useRavensAndDragonsDispatch, useRavensAndDragonsSelector } from "../frontend-state.js";
import {
    selectCurrentGameId,
    selectCurrentRuleConfiguration,
    selectCanCompleteTurn,
    selectDeclinePopup,
    selectFeedbackMessage,
    selectPendingResponsePopup,
    selectSnapshot,
    selectStatusText,
    selectUsesProvisionalTurn
} from "../features/game/gameSelectors.js";
import { gameActions } from "../features/game/gameSlice.js";
import { uiActions } from "../features/ui/uiSlice.js";
import {
    assignPlayerSeat,
    assignBotOpponent,
    claimSide,
    endGame,
    undoMove,
    completeTurn
} from "../features/game/gameThunks.js";
import { useBoardSizing } from "../hooks/useBoardSizing.js";
import { Board } from "./Board.js";
import { ControlsPanel } from "./ControlsPanel.js";
import { MoveList } from "./MoveList.js";
import { SeatPanel } from "./SeatPanel.js";
import { RulesPanel } from "./RulesPanel.js";
import { StatusBanner } from "./StatusBanner.js";

export const GameScreen = () => {
    const dispatch = useRavensAndDragonsDispatch();
    const currentGameId = useRavensAndDragonsSelector(selectCurrentGameId);
    const currentRuleConfiguration = useRavensAndDragonsSelector(selectCurrentRuleConfiguration);
    const feedbackMessage = useRavensAndDragonsSelector(selectFeedbackMessage);
    const snapshot = useRavensAndDragonsSelector(selectSnapshot);
    const statusText = useRavensAndDragonsSelector(selectStatusText);
    const usesProvisionalTurn = useRavensAndDragonsSelector(selectUsesProvisionalTurn);
    const canCompleteTurn = useRavensAndDragonsSelector(selectCanCompleteTurn);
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
    const boardShellRef = useRef<HTMLDivElement | null>(null);
    const boardDimension = getBoardDimension(snapshot);
    const columnLetters = getColumnLetters(boardDimension);
    const boardStyle = { "--board-dimension": String(boardDimension) } as CSSProperties;

    const dismissDialog = () => {
        if (feedbackMessage) {
            dispatch(gameActions.feedbackMessageSet(null));
        } else if (sessionVersion != null && pendingResponsePopup) {
            dispatch(uiActions.pendingResponseDismissed(sessionVersion));
        } else if (sessionVersion != null && declinePopup) {
            dispatch(uiActions.declineDismissed(sessionVersion));
        }
    };

    useBoardSizing(boardShellRef, true);

    return (
        <section className="game-page ravens-page">
            <h1 className="content-title">Ravens and Dragons</h1>

            <section className="game-layout">
                <section className="panel page-header-panel game-header-panel layout-info-panel">
                    <div className="page-header-copy">
                        <h2>{currentGameId ? `Game ${currentGameId}` : "Current Game"}</h2>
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
                        <StatusBanner
                            text={statusText}
                            action={(usesProvisionalTurn && snapshot?.phase === "move") || snapshot?.phase === "response" ? (
                                <button
                                    id="end-turn-button"
                                    type="button"
                                    disabled={!canCompleteTurn}
                                    onClick={() => {
                                        void dispatch(completeTurn());
                                    }}
                                >
                                    End Turn
                                </button>
                            ) : null}
                        />
                    </div>
                </section>

                <section className="panel board-panel">
                    <div className="board-shell" ref={boardShellRef}>
                        <Board />
                        <div className="board-footer">
                            <div className="board-footer-spacer" aria-hidden="true"></div>
                            <div className="column-labels bottom" id="column-labels-bottom" style={boardStyle}>
                                {columnLetters.map((letter) => (
                                    <span key={letter}>{letter}</span>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="panel side-panel turns-panel">
                    <div className="turns-panel-header">
                        <h2>Move List</h2>
                        <ControlsPanel
                            onEndGame={() => {
                                void dispatch(endGame());
                            }}
                            onUndo={() => {
                                void dispatch(undoMove());
                            }}
                        />
                    </div>

                    <MoveList />
                </section>

                <section className="panel side-panel top-panel rules-bottom-panel">
                    <RulesPanel sections={currentRuleConfiguration?.descriptionSections ?? []} />
                </section>
            </section>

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
        </section>
    );
};
