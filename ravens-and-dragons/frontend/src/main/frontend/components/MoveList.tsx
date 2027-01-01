import { useEffect, useRef } from "react";

import { useRavensAndDragonsSelector } from "../frontend-state.js";
import { selectSnapshot } from "../features/game/gameSelectors.js";
import { getGroupedMoveHistoryRows, getGameOverHistoryLabel, getLatestGameOverTurn, getTurnHistoryRows } from "../move-history.js";

export const MoveList = () => {
    const snapshot = useRavensAndDragonsSelector(selectSnapshot);
    const startingSide = useRavensAndDragonsSelector((state) => state.game.session?.selectedStartingSide);
    const turns = snapshot?.turns ?? [];
    const visibleTurns = snapshot?.phase === "response" && snapshot.pendingMove
        ? [...turns, { ...snapshot.pendingMove, capturedSquares: [] }]
        : turns;
    const turnHistoryRows = getTurnHistoryRows(visibleTurns);
    const moveRows = getGroupedMoveHistoryRows(turnHistoryRows);
    const gameOverTurn = snapshot ? getLatestGameOverTurn(snapshot.turns) : null;
    const gameOverRow = gameOverTurn ? getGameOverHistoryLabel(gameOverTurn.outcome) : null;
    const hasHistory = moveRows.length > 0 || !!gameOverRow;
    const historyContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!hasHistory) {
            return;
        }

        const historyContainer = historyContainerRef.current;
        if (!historyContainer) {
            return;
        }

        historyContainer.scrollTop = historyContainer.scrollHeight;
    }, [hasHistory, turnHistoryRows]);

    return (
        <div ref={historyContainerRef} className="turn-history">
            {moveRows.length > 0 ? (
                <ol id="move-list" className="move-list">
                    {moveRows.map((row) => (
                        <li key={row.key} className="move-list-row" value={row.moveNumber}>
                            <span className="move-list-number">{row.moveNumber}.</span>
                            <span className="move-list-cell">{row.leftLabel}</span>
                            <span className="move-list-cell">{row.rightLabel ?? ""}</span>
                        </li>
                    ))}
                </ol>
            ) : !hasHistory ? (
                <p className="turns-empty">Moves will appear here once play begins.</p>
            ) : null}
            {gameOverRow ? (
                <div id="game-over-entry" className={`game-over-row${startingSide === "dragons" ? " dragons-first" : ""}`}>
                    <span className="game-over-label">{gameOverRow}</span>
                </div>
            ) : null}
            <div className={`turns-spacer${hasHistory ? "" : " is-empty"}`} aria-hidden="true"></div>
        </div>
    );
};
