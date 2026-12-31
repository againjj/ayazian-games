# Platform Agent Instructions

This file contains instructions for work inside the `platform/` project.

- Read `platform/code-summary.md` before changing `platform/`.
- `platform/` owns shared service capabilities: authentication, account management, OAuth provider metadata, shared web exception handling, route fallback behavior, and the game module contract.
- `platform/` should not own game-specific behavior or logic.
- Keep explicit platform contracts small and extracted from current service needs.
- When changing auth/session behavior, check any game-module integration points that rely on user ids, seat ownership, or account deletion cleanup.
- When changing game runtime or shared frontend APIs, update `platform/docs/game-runtime-api.md` so games can use those APIs without reading existing usages.
