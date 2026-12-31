# Gin Rummy Code Summary

`gin-rummy/` owns a two-player human card game with configurable scoring and match options.
It has `backend` and `frontend` projects and uses shared platform runtime and player-picker contracts.

## Backend

`backend/src/main/kotlin/com/ayaziangames/ginrummy` contains module metadata and `GinRummyGameHandler.kt`.
The handler owns dealing, seats, draw/discard commands, meld evaluation, knocking/gin, scoring, and hand/game/match transitions.
Private hands and turn options appear only in viewer-specific views and direct command responses.
Completed-hand feedback is transient; subsequent hands are dealt automatically unless the game or match ends.

## Frontend

Sources live in `frontend/src/main/frontend`.

- `gin-rummy-entry.tsx` exports the shell entry, imports game styles, and installs the game-local Redux provider.
- `gin-rummy-store.tsx` and `gin-rummy-slice.ts` own create options, async game state, and shared interaction state.
- `CreateGinRummyScreen.tsx`, `GinRummyPlayScreen.tsx`, `Hand.tsx`, and `RoundResultBoard.tsx` render setup,
  live play, card interactions, and results.
- Card, client, rules, and type helpers support rendering, REST/SSE transport, and client-side choices;
  `gin-rummy.css` owns game styling.

Tests live under each child's `src/test`; the parent exposes `testBackend`, `testFrontend`, and `test`.
