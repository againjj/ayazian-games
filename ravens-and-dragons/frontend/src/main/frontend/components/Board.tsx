import type { CSSProperties } from "react";

import { useRavensAndDragonsDispatch, useRavensAndDragonsSelector } from "../frontend-state.js";
import { getBoardDimension, getColumnLetters, getRowNumbers, getSquareName, isHighlightedBoardSquare } from "../board-geometry.js";
import {
    selectCanViewerAct,
    selectCapturableSquares,
    selectDisplayedSnapshot,
    selectMarkedCaptureSquares,
    selectProvisionalTurn,
    selectResponseCaptureSquare,
    selectSelectedSquare,
    selectTargetableSquares,
    selectUsesProvisionalTurn
} from "../features/game/gameSelectors.js";
import { movePiece } from "../features/game/gameThunks.js";
import { uiActions } from "../features/ui/uiSlice.js";
import { getPieceAtSquare, normalizeSelectedSquare, sideOwnsPiece } from "../game-rules-client.js";
import type { ServerGameSnapshot, Piece } from "../game-types.js";

type BoardClickAction =
    | { type: "none" }
    | { type: "edit-draft"; square: string }
    | { type: "mark-capture"; square: string }
    | { type: "select"; square: string | null }
    | { type: "move-piece"; origin: string; destination: string };

const pieceGlyph: Record<Piece, string> = {
    dragon: "D",
    raven: "R",
    gold: "G"
};

export interface BoardViewProps {
    snapshot: ServerGameSnapshot | null;
    selectedSquare: string | null;
    canViewerAct: boolean;
    capturableSquares: string[];
    targetableSquares: string[];
    onCycleSetupSquare?: (square: string) => void;
    onCapturePiece?: (square: string) => void;
    onSelectSquare?: (square: string | null) => void;
    onMovePiece?: (origin: string, destination: string) => void;
    canMarkCapture?: boolean;
    markedCaptureSquares?: string[];
    lockedMoveSquare?: string | null;
    responseCaptureSquare?: string | null;
}

const isBlockedByResponseChoice = (
    square: string,
    selectedSquare: string | null,
    lockedMoveSquare: string | null,
    responseCaptureSquare: string | null
): boolean =>
    responseCaptureSquare !== null &&
    ((selectedSquare === responseCaptureSquare && square !== responseCaptureSquare) ||
        (lockedMoveSquare !== null && square === responseCaptureSquare));

const getSquareClassName = (
    squareName: string,
    options: {
        selectedSquare: string | null;
        targetableSquares: Set<string>;
        capturableSquares: Set<string>;
        snapshot: ServerGameSnapshot | null;
        canViewerAct: boolean;
        isDraftEditable: boolean;
        canMarkCapture: boolean;
        markedCaptureSquares: Set<string>;
        lockedMoveSquare: string | null;
        responseCaptureSquare: string | null;
    }
): string => {
    const classNames = ["square"];
    const currentPiece = options.snapshot ? getPieceAtSquare(options.snapshot, squareName) : undefined;
    const isClickable =
        !options.snapshot
            ? false
            : !options.canViewerAct
              ? false
              : options.isDraftEditable
                ? true
                : options.snapshot.phase === "capture"
                  ? options.capturableSquares.has(squareName)
                  : options.snapshot.phase === "move"
                    ? squareName === options.responseCaptureSquare ||
                      (options.canMarkCapture && options.capturableSquares.has(squareName)) ||
                      options.targetableSquares.has(squareName) ||
                      (!!currentPiece &&
                          sideOwnsPiece(options.snapshot.activeSide, currentPiece) &&
                          (!options.lockedMoveSquare || squareName === options.lockedMoveSquare))
                    : options.snapshot.phase === "response"
                      ? squareName === options.responseCaptureSquare || options.targetableSquares.has(squareName) ||
                        (!!currentPiece && sideOwnsPiece(options.snapshot.activeSide, currentPiece) &&
                            (!options.lockedMoveSquare || squareName === options.lockedMoveSquare))
                      : false;

    if (options.selectedSquare === squareName && squareName !== options.responseCaptureSquare) {
        classNames.push("selected");
    }

    if (options.snapshot && isHighlightedBoardSquare(squareName, options.snapshot)) {
        classNames.push("special-square");
    }

    if (options.snapshot?.phase === "none") {
        classNames.push("is-inactive");
    }

    if (isClickable && !isBlockedByResponseChoice(
        squareName, options.selectedSquare, options.lockedMoveSquare, options.responseCaptureSquare
    )) {
        classNames.push("is-clickable");
    }

    if (options.targetableSquares.has(squareName)) {
        classNames.push("targetable");
    }

    if (options.markedCaptureSquares.has(squareName)) {
        classNames.push("capture-marked");
    }

    return classNames.join(" ");
};

const getBoardClickAction = (
    square: string,
    snapshot: ServerGameSnapshot,
    selectedSquare: string | null,
    capturableSquares: string[],
    targetableSquares: string[],
    canViewerAct: boolean,
    isDraftEditable: boolean,
    canMarkCapture: boolean,
    lockedMoveSquare: string | null,
    responseCaptureSquare: string | null
): BoardClickAction => {
    if (!canViewerAct) {
        return { type: "none" };
    }

    if (snapshot.phase === "none") {
        return { type: "none" };
    }

    if (isDraftEditable) {
        return { type: "edit-draft", square };
    }

    if (snapshot.phase === "capture") {
        return capturableSquares.includes(square) ? { type: "mark-capture", square } : { type: "none" };
    }

    if (isBlockedByResponseChoice(square, selectedSquare, lockedMoveSquare, responseCaptureSquare)) {
        return { type: "none" };
    }

    if (square === responseCaptureSquare) {
        if (canMarkCapture && capturableSquares.includes(square)) {
            return { type: "mark-capture", square };
        }
        return { type: "select", square: selectedSquare === square ? null : square };
    }

    if (canMarkCapture && capturableSquares.includes(square)) {
        return { type: "mark-capture", square };
    }

    const currentPiece = getPieceAtSquare(snapshot, square);
    if (!selectedSquare) {
        return currentPiece &&
            sideOwnsPiece(snapshot.activeSide, currentPiece) &&
            (!lockedMoveSquare || square === lockedMoveSquare)
            ? { type: "select", square }
            : { type: "none" };
    }

    if (selectedSquare === square) {
        return { type: "select", square: null };
    }

    if (currentPiece && sideOwnsPiece(snapshot.activeSide, currentPiece)) {
        if (lockedMoveSquare && square !== lockedMoveSquare) {
            return { type: "none" };
        }
        return { type: "select", square };
    }

    return targetableSquares.includes(square)
        ? { type: "move-piece", origin: selectedSquare, destination: square }
        : { type: "none" };
};

export const BoardView = ({
    snapshot,
    selectedSquare,
    canViewerAct,
    capturableSquares,
    targetableSquares,
    onCycleSetupSquare,
    onCapturePiece,
    onSelectSquare,
    onMovePiece,
    canMarkCapture = false,
    markedCaptureSquares = [],
    lockedMoveSquare = null,
    responseCaptureSquare = null
}: BoardViewProps) => {
    const isDraftEditable = !!onCycleSetupSquare;
    const normalizedSelectedSquare = snapshot && canViewerAct
        ? selectedSquare === responseCaptureSquare
            ? selectedSquare
            : normalizeSelectedSquare({ ...snapshot, phase: "move" }, selectedSquare)
        : null;
    const capturableSquareSet = new Set(canViewerAct ? capturableSquares : []);
    const targetableSquareSet = new Set(canViewerAct ? targetableSquares : []);
    const markedCaptureSquareSet = new Set(markedCaptureSquares);
    const boardDimension = getBoardDimension(snapshot);
    const rowNumbers = getRowNumbers(boardDimension);
    const boardStyle = { "--board-dimension": String(boardDimension) } as CSSProperties;

    const handleSquareClick = (square: string): void => {
        if (!snapshot) {
            return;
        }

        const action = getBoardClickAction(
            square,
            snapshot,
            selectedSquare,
            capturableSquares,
            targetableSquares,
            canViewerAct,
            isDraftEditable,
            canMarkCapture,
            lockedMoveSquare,
            responseCaptureSquare
        );
        switch (action.type) {
            case "edit-draft":
                onCycleSetupSquare?.(action.square);
                return;
            case "mark-capture":
                onCapturePiece?.(action.square);
                return;
            case "select":
                onSelectSquare?.(action.square);
                return;
            case "move-piece":
                onMovePiece?.(action.origin, action.destination);
                return;
            case "none":
                return;
        }
    };

    return (
        <div className="board-area" style={boardStyle}>
            <div className="row-labels left" id="row-labels-left">
                {rowNumbers.map((number) => (
                    <span key={number}>{number}</span>
                ))}
            </div>
            <div id="board" className="board" aria-label={`${boardDimension} by ${boardDimension} game board`}>
                {Array.from({ length: boardDimension }, (_, rowIndex) =>
                    Array.from({ length: boardDimension }, (_, colIndex) => {
                        const squareName = getSquareName(rowIndex, colIndex, boardDimension);
                        const piece = snapshot ? getPieceAtSquare(snapshot, squareName) : undefined;

                        return (
                            <button
                                key={squareName}
                                type="button"
                                className={getSquareClassName(squareName, {
                                    selectedSquare: normalizedSelectedSquare,
                                    targetableSquares: targetableSquareSet,
                                    capturableSquares: capturableSquareSet,
                                    snapshot,
                                    canViewerAct,
                                    isDraftEditable,
                                    canMarkCapture,
                                    markedCaptureSquares: markedCaptureSquareSet,
                                    lockedMoveSquare,
                                    responseCaptureSquare
                                })}
                                data-square={squareName}
                                aria-label={`Square ${squareName}`}
                                onClick={() => {
                                    handleSquareClick(squareName);
                                }}
                            >
                                <span className="square-label">{squareName}</span>
                                {piece ? <div className={`piece ${piece}`}>{pieceGlyph[piece]}</div> : null}
                            </button>
                        );
                    })
                )}
            </div>
            <div className="column-labels bottom" id="column-labels-bottom">
                {getColumnLetters(boardDimension).map((letter) => <span key={letter}>{letter}</span>)}
            </div>
        </div>
    );
};

export const Board = () => {
    const dispatch = useRavensAndDragonsDispatch();
    const snapshot = useRavensAndDragonsSelector(selectDisplayedSnapshot);
    const selectedSquare = useRavensAndDragonsSelector(selectSelectedSquare);
    const canViewerAct = useRavensAndDragonsSelector(selectCanViewerAct);
    const capturableSquares = useRavensAndDragonsSelector(selectCapturableSquares);
    const targetableSquares = useRavensAndDragonsSelector(selectTargetableSquares);
    const usesProvisionalTurn = useRavensAndDragonsSelector(selectUsesProvisionalTurn);
    const provisionalTurn = useRavensAndDragonsSelector(selectProvisionalTurn);
    const markedCaptureSquares = useRavensAndDragonsSelector(selectMarkedCaptureSquares);
    const responseCaptureSquare = useRavensAndDragonsSelector(selectResponseCaptureSquare);

    return (
        <BoardView
            snapshot={snapshot}
            selectedSquare={selectedSquare}
            canViewerAct={canViewerAct}
            capturableSquares={capturableSquares}
            targetableSquares={targetableSquares}
            canMarkCapture={usesProvisionalTurn && provisionalTurn != null &&
                (snapshot?.phase === "move" || snapshot?.phase === "response")}
            markedCaptureSquares={markedCaptureSquares}
            lockedMoveSquare={provisionalTurn?.destination}
            responseCaptureSquare={responseCaptureSquare}
            onCapturePiece={(square) => {
                dispatch(uiActions.provisionalCaptureToggled(square));
            }}
            onSelectSquare={(square) => {
                dispatch(uiActions.selectedSquareSet(square));
            }}
            onMovePiece={(origin, destination) => {
                if (!usesProvisionalTurn) {
                    dispatch(uiActions.selectedSquareSet(null));
                    void dispatch(movePiece(origin, destination));
                    return;
                }

                const originalSquare = provisionalTurn?.origin ?? origin;
                if (destination === originalSquare) {
                    dispatch(uiActions.provisionalTurnCleared());
                    return;
                }
                dispatch(uiActions.provisionalMoveSet({ origin: originalSquare, destination }));
                dispatch(uiActions.selectedSquareSet(null));
            }}
        />
    );
};
