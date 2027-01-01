import board from "./assets/themes/standard/board.webp";
import dragon from "./assets/themes/standard/dragon.webp";
import gold from "./assets/themes/standard/gold.webp";
import raven from "./assets/themes/standard/raven.webp";
import type { Piece, ServerGameSnapshot } from "./game-types.js";

const standardAppearance = {
    id: "standard",
    board,
    pieces: { dragon, gold, raven } satisfies Record<Piece, string>
} as const;

export const getBoardAppearance = (
    snapshot: Pick<ServerGameSnapshot, "ruleConfigurationId" | "boardSize"> | null
) => snapshot?.ruleConfigurationId === "sherwood-rules" && snapshot.boardSize === 7
    ? standardAppearance
    : null;
