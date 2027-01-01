# Platform Code Summary

`platform/` provides shared backend infrastructure and the local `@ayaziangames/platform-frontend` package.
It owns generic service mechanics; game rules, state schemas, bots, and game UI belong to game modules.

## Backend

Sources live in `backend/src/main/kotlin/com/ayaziangames`.

- `auth/` owns JDBC-backed accounts, guest/local/OAuth sessions, profiles, player listing, and account cleanup.
  `PlayerAccountValidator` checks newly seated accounts transactionally; `UserReferenceCleanup` delegates game-owned cleanup.
- `web/` owns shared exception handling; `AppRoutesController.kt` supplies browser route fallback.
- `platform/game/GameModuleContract.kt` defines module metadata and the validating module registry.
- `platform/game/runtime/` defines `GameHandler` and owns game ids, opaque JSON storage, locking, stale cleanup,
  listings, REST/SSE routing, and handler dispatch. Handlers supply game-specific commands, projections, and listing data.
- Commands persist transactionally and notify streams after commit. Public broadcasts remain separate from viewer-aware
  command responses and transient feedback. Optional follow-up work computes outside the game lock; stale results are discarded.
- `backend/src/main/resources/db/migration/` contains shared auth and game-record Flyway migrations.

## Frontend

`frontend/src/main/frontend` exports auth types/API helpers, game-entry contracts, route/browser helpers,
status-aware request errors, and the shared player picker. Games supply their own seating policy.
The shared `buildGamePlayPath` helper constructs game URLs; the app owns create/play route matching.
Game entries supply screens and lifecycle functions. Helper implementation types stay private.
Session-expired and server-unavailable events let the shell handle failures consistently.
The fullscreen hook exposes browser support so the shell can hide unavailable controls.

Backend and frontend tests live under their respective `src/test` directories.
The parent exposes `testBackend`, `testFrontend`, and `test`.
See `docs/game-runtime-api.md` for integration contracts and detailed runtime behavior.
