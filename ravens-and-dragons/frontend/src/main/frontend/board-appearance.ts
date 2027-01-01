import board from "./assets/themes/standard/board.png";
import dragon from "./assets/themes/standard/dragon.png";
import gold from "./assets/themes/standard/gold.png";
import raven from "./assets/themes/standard/raven.png";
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
