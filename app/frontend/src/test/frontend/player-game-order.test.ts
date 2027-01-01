import { expect, test } from "vitest";
import { comparePlayerGames } from "../../main/frontend/features/playerGames/playerGameOrder.js";

const game = (gameName: string, gameId: string) => ({
    gameName, gameId, gameSlug: "test-game", isCurrentUserTurn: false
});

test.each([
    ["Gin Rummy", "Z", "Ravens and Dragons", "A", -1],
    ["Tic-Tac-Toe", "A", "Ravens and Dragons", "Z", 1],
    ["Ravens and Dragons", "A", "Ravens and Dragons", "Z", -1],
    ["Ravens and Dragons", "Z", "Ravens and Dragons", "A", 1],
    ["Ravens and Dragons", "A", "Ravens and Dragons", "A", 0]
] as const)("orders %s: %s against %s: %s", (leftName, leftId, rightName, rightId, expected) => {
    expect(comparePlayerGames(game(leftName, leftId), game(rightName, rightId))).toBe(expected);
});
