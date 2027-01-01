# Code Summary

## Architecture

This is a Spring Boot/Kotlin service for browser-based games, organized as a Gradle multi-project build.
Every top-level project has `backend` and `frontend` children.

- `app/` assembles the runnable backend, React browser shell, and executable `ayazian-games.jar`.
- `platform/` owns authentication, accounts, shared web handling, game module contracts, opaque game persistence,
  REST/SSE routing, and shared frontend APIs/components.
- `tic-tac-toe/`, `gin-rummy/`, `lunar-base/`, and `ravens-and-dragons/` own their respective rules, payloads, UI,
  assets, and tests. Ravens and Dragons also owns bots and machine training.
- `mtg/` contains a local-only placeholder integration and a separate developing rules engine.

The app explicitly registers backend modules and imports frontend game entries. The shell filters available games
against `GET /api/games/modules`. Game modules depend on platform contracts, not on other games.
Read each project's `AGENTS.md` and `code-summary.md` before changing it.

## Runtime

- Browser routes include `/login`, `/lobby`, `/profile`, `/{gameSlug}/create`, and `/g/{gameId}`.
- `/api/auth` handles authentication and accounts. `/api/games/{gameSlug}` creates games;
  `/api/games/{gameId}` provides reads, `/view`, `/commands`, and `/stream`.
- Shared endpoints list registered modules, public unfinished games, and a signed-in player's games (`/mine`,
  with `/mine/stream` for live menu updates).
- Platform stores canonical game-owned JSON and delegates rules, projections, and listing details to game handlers.
  Commands use transactions and per-game locking; stream notifications and optional follow-up work run after commit.
- Public streams exclude private player data; viewer-specific reads and direct command responses may include it.
  Transient command feedback can be returned or broadcast without persistence.
- Database state survives restarts; SSE fanout is in memory per app instance. Browser streams close on errors.
  Shared frontend helpers distinguish session expiry from server/network failure.

## Build And Configuration

Java 21 and the Gradle wrapper are required; Gradle manages frontend Node/npm.
Each frontend owns its npm manifest and lockfile, including shared build/test dependencies; audit each frontend separately.

- `./gradlew bootRun` builds and runs the app, loads root `.env.local` when present, and enables local `mtg`.
- `./gradlew testBackend`, `testFrontend`, and `test` run the corresponding aggregate suites; `check` adds packaging checks.
- `./gradlew bootJar` assembles the backend with the app's Vite frontend bundle. Railway runs `ayazian-games.jar`.
- `buildSrc/src/main/kotlin/FrontendProjectConventionPlugin.kt` centralizes frontend tasks;
  `gradle/paired-project.gradle.kts` supplies parent-project test wiring.
- `app/local-env.gradle.kts` owns local environment loading; app backend `application.properties` owns runtime defaults.
  The service defaults to port 8080 and a local H2 file database, with PostgreSQL supported through configuration.
  Google OAuth is optional. Packaged starts use the process environment and omit local-only modules by default.

## Guides

- `docs/adding-a-new-game.md`: end-to-end game integration.
- `platform/docs/game-runtime-api.md`: backend runtime and shared frontend contracts.
- `app/docs/adding-game-to-app.md`: app registration and packaging.
- `docs/todo.md`: unfinished planned work.
- `docs/profiling-runbook.md` and `docs/machine-training-runbook.md`: specialized operational workflows.
