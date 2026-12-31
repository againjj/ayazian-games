# Tic-Tac-Toe Code Summary

`tic-tac-toe/` owns a 3x3 game: X moves first, marks alternate, and a line win or full-board draw ends play.
It has `backend` and `frontend` projects and depends on platform contracts rather than other games.

- `backend/src/main/kotlin/com/ayaziangames/tictactoe/TicTacToeGameModuleDefinition.kt` declares module metadata.
- `TicTacToeGameHandler.kt` in the same directory creates boards, validates commands, detects results, and supplies
  public listing data. This game has no seat ownership.
- `frontend/src/main/frontend/tic-tac-toe-entry.tsx` exports the shell entry and owns create/play UI and REST/SSE integration.
- Tests live under each child's `src/test`; the parent exposes `testBackend`, `testFrontend`, and `test`.
