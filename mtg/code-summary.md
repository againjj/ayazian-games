# Magic: the Gathering Code Summary

`mtg/` has `backend` and `frontend` projects. Its local-only app integration is a placeholder that creates an active game
and supports only `endGame`. The developing rules engine and DSL are separate from that integration.

## Backend

Sources live in `backend/src/main/kotlin/com/ayaziangames/mtg`.

- `MtgGameModuleDefinition.kt` and `MtgGameHandler.kt` implement platform registration and the placeholder commands.
- `model/` owns immutable cards, spells, permanents, players, zones, game state, and action logs.
  Physical cards retain identity across zone changes; stable object ids and typed references survive immutable updates.
  `update(...)` methods preserve existing instances when unchanged.
- `dsl/` constructs cards, games, states, and actions through scoped typed builders. Declarative fields are single-assignment;
  construction validates invariants and resolves zone entries to physical deck cards.
- `engine/` owns legal input, state transitions, and the local `OracleDatabase` card set.
  Player choices become object-referenced game actions/events in an ordered log. Forced transitions run automatically.
  The early engine supports turn/priority progression, land play, simplified casting/resolution, and win/loss handling.

Model data, DSL construction/validation, and engine transitions remain separate. Derived presentation and availability
are not canonical stored state. Backend tests mirror production areas under `backend/src/test/kotlin/com/ayaziangames/mtg`.

## Frontend

`frontend/src/main/frontend/mtg-entry.tsx` exports the shell entry, a minimal create screen, and an end-game play screen
with shared error handling and REST/SSE integration. The parent exposes `testBackend`, `testFrontend`, and `test`.
