# Agent Instructions

This file contains repository-wide instructions for AI-assisted work in this project.

## Required Startup Step

- Before making changes, read this file and `code-summary.md` at the repository root.
- Also read the `AGENTS.md` and `code-summary.md` files for each top-level project you reasonably expect to touch.
- Before reading project-level context files, infer the likely ownership area from the user's request.

## Project Priorities

- Do not make changes until the user explicitly asks for implementation work. A request that describes a feature, fix, or desired outcome is not by itself permission to edit. Default to proposing a plan only.
- Preserve existing behavior unless the user explicitly asks to change it.
- Prefer small, reviewable refactors over broad rewrites.
- When choosing between a narrow tweak and a change that makes the code simpler, more understandable, more maintainable, or less bug prone, choose the more maintainable change.
- Keep the codebase easy to extend for future rule and service-boundary changes.
- When in doubt, optimize for clarity and testability over cleverness.
- Treat roughly 120 characters as a code readability guideline, not a hard limit. Do not over-wrap otherwise readable code merely to meet the target.
- Ask before making changes that:
  - introduce persistence or networking
  - materially redesign the UI
  - alter the build or test workflow in a way that affects how the app is run
  - introduce slugged routes or split stored game-session metadata across new tables

## Planning And Todo Rules

- `docs/todo.md` is the canonical list of planned work.
- Do not update `docs/todo.md` or backing plan files during discussion, investigation, or planning.
- Add items to `docs/todo.md` only at an explicit wrap-up point, such as before a commit. Only add unfinished work.
- When work is completed, remove it from `docs/todo.md` and remove any backing plan files.
- Keep `docs/todo.md` issue-tracker-like: each item should explain the planned outcome, why it matters, and where to find supporting details.

## Documentation Rules

- Keep `README.md` human-focused and limited to the current state of the repository. Do not include historical implementaiton notes.
- Keep root `code-summary.md` focused on service-wide architecture, build/runtime flow, and cross-project responsibilities.
- Keep project-level `code-summary.md` files focused on the files and behavior owned by that project.
- Keep `docs/adding-a-new-game.md`, `platform/docs/game-runtime-api.md`, and `app/docs/adding-game-to-app.md` current enough that a new game can be added without reading existing game implementations.
- When moving or splitting docs, update file references.

## Architecture Rules

- `platform/` owns shared service capabilities: authentication, shared web error handling, route fallback, the game module contract, and reusable platform boundaries.
- `app/` owns the runnable Spring Boot application, deployed jar assembly, and explicit registration of included game modules.
- `ravens-and-dragons/` owns Ravens and Dragons game rules, game APIs, game-specific persistence payloads, frontend UI, assets, bots, machine training, and tests.
- Do not persist data that can be derived from other persisted state.
- Do not persist any data derived from action or rule state. Store canonical state instead, and derive everything else.
- Any sub-project named `X` that contains both backend and frontend code must contain two sub-projects named `backend` and `frontend`; `X:testBackend` must run the backend tests, `X:testFrontend` must run the frontend tests, and `X:test` must depend on both `X:testBackend` and `X:testFrontend`.
- Each game should live in its own sub-project; do not merge separate games into a single game module. A game module should never depend on another game module.
- New game frontends should use Redux for game UI state, async game loading/submission status, and client-only interaction state that crosses component boundaries.
- Do not move gameplay rules or game-specific semantics into `platform/` or `app/`.
- The frontend should keep wire types, game logic, formatting, and other helpers out of React components.
- Reuse existing helpers before adding new parallel logic paths.
- Remove dead code and unused imports when editing related files.
- Add comments only when the intent is not already obvious from the code.

## Testing Rules

- Keep tests as independent as possible so they remain safe to run in parallel.
- Avoid shared mutable state, order dependencies, and shared database rows between tests unless the test explicitly owns and resets that state.
- When any build, test, npm, dependency, or audit command reports vulnerabilities, prominently tell the user as soon as they are noticed, including the reported count and severity when available.
- Frontend async failures must preserve the difference between authentication/session expiry and server/network failure. Do not silently turn failed loads into empty lists or no-op stream errors.
- When fixing a bug, start by writing or updating a test that reproduces the failure before fixing the implementation.
- Keep tests focused on behavior rather than implementation details.
- Production code must have condition coverage: add tests for every possible result of each condition, including validation guards and no-op identity-preservation paths.
- Run `./gradlew test` before finishing code changes whenever practical.
- Do not claim behavior is unchanged unless the relevant tests pass or you clearly say verification was not completed.
- When adding a new browser route, add a test that proves the route can be loaded directly by URL.

## Commit And PR Rules

- Before creating a commit, make sure all tests pass.
- Before creating a commit, update the relevant `code-summary.md` files and `README.md` if appropriate. `code-summary.md` files must be **concise**; do not add information that is not generally relevant.
- Commit messages must use a short, meaningful title line.
- Commit message bodies must include a full description of what changed and why those changes were made.

## Deployment Rules

- When the user asks to deploy to Railway, treat the deploy as incomplete until you verify that it finished successfully.
- Railway deploys for this service typically take about 5 minutes from `railway up` to `SUCCESS`. If a deployment is still in `BUILDING` or `DEPLOYING` after about 10 minutes, treat that as unusually long and stop polling.

## Review Rules

- In review mode, prioritize behavior regressions, rule mismatches, missing or stale tests, and architecture drift between projects.
- Call out maintainability issues when they make future game-rule or service-boundary changes riskier.

## Useful Commands

- Run the app: `./gradlew bootRun`
- Run all tests: `./gradlew test`
- Run backend tests: `./gradlew testBackend`
- Run frontend tests: `./gradlew testFrontend`
- Run full checks: `./gradlew check`
- Remove all games from the local H2 database: `scripts/remove-local-games.sh`
- Remove local H2 games for one game slug: `scripts/remove-local-games.sh <game-slug>`
- Run a module's backend tests: `./gradlew :<module>:backend:test`
- Run a module's frontend tests: `./gradlew :<module>:frontend:test`
- Run all of a module's tests: `./gradlew :<module>:test`
ical.

## Local Run Rules

- If the user asks to start the app and no app terminal session is attached to the current thread, create one first.
- If the user asks to start the server, first try the default app configuration.
- When starting the server locally, always load environment variables from `.env.local`.
- If the server was started in an active terminal session, try stopping it with `Ctrl-C` before using other process-killing commands.
- When the default port is busy, report the port conflict to the user and stop there.
