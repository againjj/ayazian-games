# Lunar Base Code Summary

`lunar-base/` owns a 2–6 player card-table game with private hands, shared piles/supply, player boards, and resumable card actions.
Its `backend` and `frontend` projects depend on shared platform contracts rather than other games.

## Backend

Sources live in `backend/src/main/kotlin/com/ayaziangames/lunarbase`.

- `LunarBaseGameModuleDefinition.kt` declares module metadata; `LunarBaseGameHandler.kt` owns creation, seats,
  command validation, private views, and turn orchestration.
- `LunarBaseState.kt` defines runtime and persisted state. Canonical card identities are stored; catalog metadata,
  board summaries, action presentation, and win results are derived for reads.
- `LunarBaseActionEngine.kt` executes resumable actions, actor-specific choices, interrupts, and static/triggered effects.
  `LunarBaseActionText.kt` formats action descriptions.
- `LunarBaseBoardRules.kt` owns placement/connectors and board summaries; `LunarBaseEndGameRules.kt` derives outcomes.
- `LunarBaseDeckFactory.kt`, `LunarBaseCatalogCards.kt`, and `cards/` own physical cards, catalog views, and the typed card DSL.
  `backend/src/main/resources/card-sets/standard-cards.kts` is the canonical standard deck and is compiled at build time.

Public streams hide private hands; acting-user command responses include viewer-specific state.

## Frontend

Sources live in `frontend/src/main/frontend`.

- `lunar-base-entry.tsx` integrates the shell and coordinates create/play UI, commands, streams, player picking,
  interactions, and movement animations.
- `LunarBaseCard.tsx` and `LunarBasePlayerBoard.tsx` render cards and boards.
- `lunar-base-api.ts` owns transport; types, game-logic, board-rules, and card-interactions helpers own wire shapes,
  palette, view derivations, placement hints, and interaction decisions.
- `useLunarBaseZoom.ts` owns table zoom; `lunar-base.css` owns game layout and animation styles.

Tests live under each child's `src/test`; the parent exposes `testBackend`, `testFrontend`, and `test`.
