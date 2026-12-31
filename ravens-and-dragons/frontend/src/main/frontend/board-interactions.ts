import { getPieceAtSquare, sideOwnsPiece } from "./game-rules-client.js";
import type { ServerGameSnapshot } from "./game-types.js";

type BoardClickAction =
    | { type: "none" }
    | { type: "edit-draft"; square: string }
    | { type: "mark-capture"; square: string }
    | { type: "select"; square: string | null }
    | { type: "move-piece"; origin: string; destination: string };

export const isBlockedByResponseChoice = (
    square: string,
    selectedSquare: string | null,
    lockedMoveSquare: string | null,
    responseCaptureSquare: string | null
): boolean =>
    responseCaptureSquare !== null &&
    ((selectedSquare === responseCaptureSquare && square !== responseCaptureSquare) ||
        (lockedMoveSquare !== null && square === responseCaptureSquare));

export const getBoardClickAction = (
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

export const canDragBoardPiece = (
    square: string,
    snapshot: ServerGameSnapshot | null,
    options: {
        isDraftEditable: boolean;
        canViewerAct: boolean;
        selectedSquare: string | null;
        lockedMoveSquare: string | null;
        responseCaptureSquare: string | null;
    }
): boolean =>
    !!snapshot && !options.isDraftEditable && options.canViewerAct &&
    (snapshot.phase === "move" || snapshot.phase === "response") &&
    square !== options.responseCaptureSquare &&
    !isBlockedByResponseChoice(
        square, options.selectedSquare, options.lockedMoveSquare, options.responseCaptureSquare
    ) &&
    !!snapshot.board[square] && sideOwnsPiece(snapshot.activeSide, snapshot.board[square]) &&
    (!options.lockedMoveSquare || square === options.lockedMoveSquare);
