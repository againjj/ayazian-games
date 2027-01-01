import type { PlayerGameListing } from "./playerGamesClient.js";

const compareText = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;

export const comparePlayerGames = (left: PlayerGameListing, right: PlayerGameListing): number =>
    compareText(left.gameName, right.gameName) || compareText(left.gameId, right.gameId);
