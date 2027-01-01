import { describe, expect, test } from "vitest";

import { buildGamePlayPath } from "../../main/frontend/game-entry.js";

describe("buildGamePlayPath", () => {
    test.each([
        ["CFGHJMP", "/g/CFGHJMP"],
        [" CFGHJMP ", "/g/CFGHJMP"],
        ["A/B ?#%", "/g/A%2FB%20%3F%23%25"],
        ["", "/g/"]
    ])("builds the shared play path for %j", (gameId, expectedPath) => {
        expect(buildGamePlayPath(gameId)).toBe(expectedPath);
    });
});
