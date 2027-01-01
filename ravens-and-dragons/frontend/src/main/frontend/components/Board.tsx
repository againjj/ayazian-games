import type { CSSProperties } from "react";

import { getBoardAppearance } from "../board-appearance.js";
import { canDragBoardPiece, getBoardClickAction, isBlockedByResponseChoice } from "../board-interactions.js";
import { useBoardDrag } from "../hooks/useBoardDrag.js";
import { useRavensAndDragonsDispatch, useRavensAndDragonsSelector } from "../frontend-state.js";
import { getBoardDimension, getColumnLetters, getRowNumbers, getSquareName, isHighlightedBoardSquare } from "../board-geometry.js";
import {
    selectCanViewerAct,
    selectCapturableSquares,
    selectDisplayedSnapshot,
    selectMarkedCaptureSquares,
    selectProvisionalTurn,
    selectResponseCaptureSquares,
    selectSelectedSquare,
    selectTargetableSquares,
    selectUsesProvisionalTurn
} from "../features/game/gameSelectors.js";
import { movePiece } from "../features/game/gameThunks.js";
import { uiActions } from "../features/ui/uiSlice.js";
import { getPieceAtSquare, normalizeSelectedSquare, sideOwnsPiece } from "../game-rules-client.js";
import type { ServerGameSnapshot, Piece } from "../game-types.js";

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
    responseCaptureSquares?: string[];
}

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
        responseCaptureSquares: string[];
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
                    ? options.responseCaptureSquares.includes(squareName) ||
                      (options.canMarkCapture && options.capturableSquares.has(squareName)) ||
                      options.targetableSquares.has(squareName) ||
                      (!!currentPiece &&
                          sideOwnsPiece(options.snapshot.activeSide, currentPiece) &&
                          (!options.lockedMoveSquare || squareName === options.lockedMoveSquare))
                    : options.snapshot.phase === "response"
                      ? options.responseCaptureSquares.includes(squareName) ||
                        (options.canMarkCapture && options.capturableSquares.has(squareName)) ||
                        options.targetableSquares.has(squareName) ||
                        (!!currentPiece && sideOwnsPiece(options.snapshot.activeSide, currentPiece) &&
                            (!options.lockedMoveSquare || squareName === options.lockedMoveSquare))
                      : false;

    if (options.selectedSquare === squareName && !options.responseCaptureSquares.includes(squareName)) {
        classNames.push("selected");
    }

    if (options.snapshot && isHighlightedBoardSquare(squareName, options.snapshot)) {
        classNames.push("special-square");
    }

    if (options.snapshot?.phase === "none") {
        classNames.push("is-inactive");
    }

    if (isClickable && !isBlockedByResponseChoice(
        squareName, options.selectedSquare, options.lockedMoveSquare, options.responseCaptureSquares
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
    responseCaptureSquares = []
}: BoardViewProps) => {
    const isDraftEditable = !!onCycleSetupSquare;
    const normalizedSelectedSquare = snapshot && canViewerAct
        ? selectedSquare !== null && responseCaptureSquares.includes(selectedSquare)
            ? selectedSquare
            : normalizeSelectedSquare({ ...snapshot, phase: "move" }, selectedSquare)
        : null;
    const capturableSquareSet = new Set(canViewerAct ? capturableSquares : []);
    const targetableSquareSet = new Set(canViewerAct ? targetableSquares : []);
    const markedCaptureSquareSet = new Set(markedCaptureSquares);
    const boardDimension = getBoardDimension(snapshot);
    const appearance = getBoardAppearance(snapshot);
    const rowNumbers = getRowNumbers(boardDimension);
    const boardStyle = { "--board-dimension": String(boardDimension) } as CSSProperties;

    const canDragSquare = (square: string): boolean => canDragBoardPiece(square, snapshot, {
        isDraftEditable, canViewerAct, selectedSquare, lockedMoveSquare, responseCaptureSquares
    });

    const drag = useBoardDrag({
        snapshot,
        canViewerAct,
        canDragSquare,
        onStart: (square) => onSelectSquare?.(square),
        onDrop: (origin, destination) => {
            if (!canDragSquare(origin)) return;
            const action = getBoardClickAction(
                destination, snapshot!, origin, capturableSquares, targetableSquares,
                canViewerAct, false, canMarkCapture, lockedMoveSquare, responseCaptureSquares
            );
            if (action.type === "move-piece") onMovePiece?.(action.origin, action.destination);
        }
    });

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
            responseCaptureSquares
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
        <div className="board-area" style={boardStyle} data-board-appearance={appearance?.id ?? "classic"}>
            <div className="row-labels left" id="row-labels-left">
                {rowNumbers.map((number) => (
                    <span key={number}>{number}</span>
                ))}
            </div>
            <div id="board" className="board" aria-label={`${boardDimension} by ${boardDimension} game board`}
                style={appearance ? { backgroundImage: `url("${appearance.board}")` } : undefined}>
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
                                    responseCaptureSquares
                                })}
                                data-square={squareName}
                                data-draggable={canDragSquare(squareName) || undefined}
                                data-dragging={drag.preview?.origin === squareName || undefined}
                                onPointerDown={(event) => drag.onPointerDown(event, squareName)}
                                onPointerMove={drag.onPointerMove}
                                onPointerUp={drag.onPointerUp}
                                onPointerCancel={drag.onPointerCancel}
                                onLostPointerCapture={drag.onPointerCancel}
                                onDragStart={(event) => event.preventDefault()}
                                aria-label={`Square ${squareName}`}
                                onClick={(event) => {
                                    if (drag.shouldSuppressClick(event.detail)) return;
                                    handleSquareClick(squareName);
                                }}
                            >
                                <span className="square-label">{squareName}</span>
                                {piece ? (
                                    <div
                                        className={`piece ${piece}`}
                                        style={drag.preview?.origin === squareName
                                            ? { transform: `translate(${drag.preview.dx}px, ${drag.preview.dy}px)` }
                                            : undefined}
                                    >
                                        {appearance
                                            ? <img src={appearance.pieces[piece]} alt={piece} draggable={false} />
                                            : pieceGlyph[piece]}
                                    </div>
                                ) : null}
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
    const responseCaptureSquares = useRavensAndDragonsSelector(selectResponseCaptureSquares);

    return (
        <BoardView
            snapshot={snapshot}
            selectedSquare={selectedSquare}
            canViewerAct={canViewerAct}
            capturableSquares={capturableSquares}
            targetableSquares={targetableSquares}
            canMarkCapture={usesProvisionalTurn && (provisionalTurn != null || responseCaptureSquares.length > 0) &&
                (snapshot?.phase === "move" || snapshot?.phase === "response")}
            markedCaptureSquares={markedCaptureSquares}
            lockedMoveSquare={provisionalTurn?.destination}
            responseCaptureSquares={responseCaptureSquares}
            onCapturePiece={(square) => {
                dispatch(provisionalTurn
                    ? uiActions.provisionalCaptureToggled(square)
                    : uiActions.responseCaptureToggled(square));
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
