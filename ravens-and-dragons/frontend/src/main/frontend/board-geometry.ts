import type { ServerGameSnapshot } from "./game-types.js";

export const supportedBoardSizes = [5, 7, 9, 11] as const;
type SupportedBoardSize = (typeof supportedBoardSizes)[number];
const maxBoardSize = supportedBoardSizes[supportedBoardSizes.length - 1];
const maxColumnLetters = Array.from({ length: maxBoardSize }, (_, index) => String.fromCharCode(97 + index));
export const columnLetters = ["a", "b", "c", "d", "e", "f", "g"];
export const rowNumbers = ["7", "6", "5", "4", "3", "2", "1"];
export const boardDimension = columnLetters.length;

const requireSupportedBoardSize = (boardSize: number): SupportedBoardSize => {
    if (!supportedBoardSizes.includes(boardSize as SupportedBoardSize)) {
        throw new Error(`Board size must be one of: ${supportedBoardSizes.join(", ")}.`);
    }
    return boardSize as SupportedBoardSize;
};

export const getColumnLetters = (boardSize: number): string[] =>
    maxColumnLetters.slice(0, requireSupportedBoardSize(boardSize));

export const getRowNumbers = (boardSize: number): string[] =>
    Array.from(
        { length: requireSupportedBoardSize(boardSize) },
        (_, index) => String(boardSize - index)
    );

export const getBoardDimension = (snapshot: Pick<ServerGameSnapshot, "boardSize"> | null | undefined): number =>
    snapshot?.boardSize ?? boardDimension;

export const getSquareName = (rowIndex: number, colIndex: number, boardSize: number = boardDimension): string =>
    `${getColumnLetters(boardSize)[colIndex]}${getRowNumbers(boardSize)[rowIndex]}`;

export const getCenterSquare = (boardSize: number): string => {
    const columns = getColumnLetters(boardSize);
    const rows = getRowNumbers(boardSize);
    const columnIndex = Math.floor(boardSize / 2);
    const rowIndex = boardSize - columnIndex - 1;
    return `${columns[columnIndex]}${rows[rowIndex]}`;
};

const isCornerSquare = (square: string, boardSize: number): boolean => {
    const columns = getColumnLetters(boardSize);
    return [
        `${columns[0]}1`,
        `${columns[0]}${boardSize}`,
        `${columns[boardSize - 1]}1`,
        `${columns[boardSize - 1]}${boardSize}`
    ].includes(square);
};

export const isHighlightedBoardSquare = (
    square: string,
    snapshot: Pick<ServerGameSnapshot, "specialSquare" | "boardSize">
): boolean => square === snapshot.specialSquare || isCornerSquare(square, snapshot.boardSize);
