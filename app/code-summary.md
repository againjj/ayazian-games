# App Code Summary

`app/` assembles the Spring Boot service and deployed React shell from platform and game modules.
It owns application wiring and packaging; rules and game UI remain in their game projects.

## Backend

- `backend/src/main/kotlin/com/ayaziangames/AyazianGamesApplication.kt` is the entrypoint. It enables scheduling,
  provides the clock and cleanup delay, and explicitly registers game modules. MTG is enabled only by local-module configuration.
- `backend/src/main/resources/application.properties` defines datasource, port, session, migration, and cleanup settings.
- `backend/build.gradle.kts` packages the app frontend into `ayazian-games.jar`.
  `local-env.gradle.kts` loads root `.env.local` for `bootRun` and verifies its parser.

## Frontend

Sources live in `frontend/src/main/frontend`.

- `App.tsx` owns authentication bootstrap, login/lobby/profile routes, game-entry selection, and shell-level errors.
  Available games are filtered against the server's registered modules. Game-owned screens live in a content boundary
  keyed by game slug; switching game areas during same-document navigation resets their local state without remounting
  the shared shell.
- `components/AppHeader.tsx` and `AppFooter.tsx` provide persistent, memoized shell components. The header owns menu
  interaction state, sorts seated/current games by name then ID, and collapses the menu on URL changes.
  Its logo retains the same DOM nodes across login/logout, while menu/authentication details update independently.
  `GameLinkCopyButton` and `helpers/copyGameLink.ts` copy game links as rich text with a labeled plain-text fallback.
  Navigation, menu links, and copied links use platform's shared `buildGamePlayPath` URL builder.
- `hooks/useGameRoute.ts` coordinates URL changes and game loading. Play screens mount with their final game ID
  after loading settles; superseded navigation requests cannot activate a destination. Navigation callbacks are stable,
  and revisiting the current destination preserves its content. Lobby session refreshes keep ready content mounted.
- `app/store.ts` assembles app auth and Ravens integration reducers; `features/auth/` owns browser auth/profile state.
- `features/playerGames/playerGamesClient.ts` loads and streams seated games for turn-aware navigation.
- `styles/styles.css` owns shared shell/layout styles: fluid rem-based spacing/headings, container-aware forms,
  a shared 2.375rem button/form minimum height, and a single-row header with truncating usernames. Game packages own detailed game styling.
  Page columns compress above 500 CSS pixels; phone layouts apply at 500 pixels and below.
  The shell hides fullscreen controls when the browser reports them unavailable.
- `frontend/build.gradle.kts` builds the Vite bundle and prepares imported game-package dependencies.

Backend tests cover assembled-service wiring; frontend tests cover shell, auth, lobby, profile, and routing.
The parent exposes `testBackend`, `testFrontend`, `test`, `bootRun`, and `bootJar`.
See `docs/adding-game-to-app.md` for module registration steps.
