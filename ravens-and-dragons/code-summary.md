# Ravens And Dragons Code Summary

`ravens-and-dragons/` owns the game's rules, payloads, React UI, assets, bots, machine training, and tests.
Its `backend` and `frontend` projects integrate through platform contracts; the deployed shell belongs to `app/`.

## Backend

Sources live in `backend/src/main/kotlin/com/ayaziangames/game`.

- `RavensAndDragonsGameModuleDefinition.kt` declares module metadata; `RavensAndDragonsGameHandler.kt` adapts
  platform JSON records to game services, views, listings, and post-commit bot work, including legacy payload normalization.
- `model/` defines snapshots, sessions, commands, and undo state. Boards map square names to raven/dragon/gold pieces.
- `rules/` owns board geometry, setup, and Free Play/Sherwood execution.
- `session/` owns command authorization, seats, bot assignment, undo, and account-reference cleanup.
- `persistence/` owns game payload serialization; platform owns generic record storage.
- `bot/`, `bot/strategy/`, and `bot/machine/` contain bot execution, search strategies, and Michelle artifact integration.
- `backend/src/train/kotlin/com/ayaziangames/training` contains offline self-play/training and the CLI;
  bundled artifacts live under `backend/src/main/resources/bots/machine-trained`.

Free Play stages moves and optional captures until `End Turn`. Sherwood supports automatic or explicit captures;
explicit captures allow exposing friendly pieces and can enter a persisted opponent-response phase.
Responses may capture multiple exposed pieces, recorded in turn history, while keeping the responder's turn.
Seats gate actions, and viewer-specific projections control private response details.
Bot replies run after the human command commits; undo groups human/bot exchanges.

## Frontend

Sources live in `frontend/src/main/frontend`.

- `ravens-and-dragons-entry.ts` integrates create/play screens and lifecycle with the shell.
  `app-integration.ts` and `frontend-state.ts` expose host contracts without importing the app back into the game.
- `components/` renders setup, board, controls, seats, rules, and history. `RavensLayout.tsx` shares the page,
  board sizing, side-panel, and rules containers; create/play modes retain their distinct height and scrolling behavior.
  Screens supply game-specific content and actions. `ravens-and-dragons.css` owns proportional board and responsive styling.
  `assets/capture-marker.svg` renders capture indicators with thick red strokes and a white outline.
  `board-appearance.ts` selects bundled WebP board and piece images from `assets/themes/standard/` for 7×7 Sherwood Rules;
  `assets/themes/README.md` guides theme authors; each theme keeps source artwork in `originals/` and references in
  `reference/`. The standard web assets use a 1400px board and 200px pieces.
  a transparent button grid preserves board interactions. Other configurations retain the CSS board and lettered pieces.
  Seat headers follow the starting side to align with paired move-history columns; game-over text follows Ravens.
  Active Free Play exposes End Game to the acting player; finished history omits the pre-play empty-state prompt.
  The turn button reads Capture while response captures are selected, and End Turn otherwise.
  Gameplay supports click moves and pointer drag and drop; `board-interactions.ts` shares interaction guards,
  and `hooks/useBoardDrag.ts` owns pointer capture, preview, and cancellation.
- `features/game/` owns Redux game/draft state, selectors, thunks, and streaming;
  `features/ui/` owns local selection; `features/host/` adapts shared auth actions.
  Undo clears local staged moves and capture selections before requesting backend history undo, including shared-seat play.
- `game-client.ts` owns REST/SSE transport; wire types, geometry, rule-view helpers, move history, and hooks remain separate.

Tests live under each child's `src/test`. The parent exposes `testBackend`, `testFrontend`, and `test`.
`./gradlew botMatchHarnessTest` runs the separate soak harness; `runMachineTraining` runs offline training.
See root `docs/machine-training-runbook.md` for training workflows.
