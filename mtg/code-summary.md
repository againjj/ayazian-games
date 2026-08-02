# Magic: the Gathering Code Summary

## Overview

`mtg/` is the Magic: the Gathering game module. It currently owns a minimal placeholder application integration that can create a game and finish it through a single command, plus an early local rules engine and type-safe builder DSL for describing cards, player zones, turn state, actions, and focused engine tests.

The parent project has two child projects:

- `mtg/backend`
- `mtg/frontend`

## Backend Project

- `mtg/backend/build.gradle.kts`
  - Kotlin/JVM backend module with Java 21.
  - Depends on `:platform:backend` only.
- `src/main/kotlin/com/ayaziangames/mtg/MtgGameModuleDefinition.kt`
  - Magic: the Gathering implementation of the platform game module contract.
  - Declares the `mtg` slug and `/mtg/create` browser route.
- `src/main/kotlin/com/ayaziangames/mtg/MtgGameHandler.kt`
  - Implements the platform `GameHandler` port for Magic: the Gathering.
  - Creates an active placeholder game, validates `endGame` commands by version, finishes the game, and preserves platform-owned listing flags.
  - Supplies Magic: the Gathering public-listing display data and reports no player seats for the shared player-game menu because this placeholder has no seat ownership.
- `src/main/kotlin/com/ayaziangames/mtg/dsl/`
  - Owns the type-safe builder DSL for card databases, games, game states, and actions. DSL files are paired with the model files they build: `ActionDsl.kt`, `CardDatabaseDsl.kt`, `GameDsl.kt`, and `GameStateDsl.kt`; `GenericDsl.kt` and `SingleAssignment.kt` hold shared DSL plumbing. Public use flows through top-level and scoped value constructors such as `cardDatabase`, `cardDefinition`, `gameState`, `player`, `permanent`, and action helpers, while builder constructors and build helpers remain internal. Builder variables are single-assignment, including required card database `name` and `cardDefinitions`, game `state`, game-state `players`, player `deck`, `library`, `hand`, `battlefield`, `stack`, and `graveyard`, and action `player`/`action`. The action DSL supports drawing, untapping permanent indexes, passing priority with `passPriority()`, playing hand cards with `play(handCard(index))`, casting spells with `cast(handCard(index))`, paying spell mana by tapping battlefield permanents with `tap(index, ...)`, and cleanup discarding hand-card indexes. The game-state DSL supports life, `landsPlayedThisTurn`, stack cards, optional player `winLossState`, and `playerWithPriority`, which defaults to 0 in priority states and is invalid outside priority states. The DSL rejects empty card database and card definition names, rejects duplicate card definitions, requires card definitions to declare at least one type, rejects subtypes that do not match any declared card type, requires power/toughness to be specified together, builds identity-distinct deck card and permanent instances, resolves zone cards by index to existing deck instances, validates legal phase/step combinations, and enforces player-state constraints around required decks, life totals, nonnegative land-play counts, active-player range, player-with-priority range, zone membership, card uniqueness across zones, and full deck coverage.
- `src/main/kotlin/com/ayaziangames/mtg/model/`
  - Owns immutable Magic: the Gathering model data for card definitions/databases, card supertypes/types/subtypes, mana symbols, physical cards, games, game states, player states, zones, permanents, win/loss state, and player actions. Card definition supertypes, card types, and subtypes are sealed-interface taxonomies with singleton values; each `CardType` exposes the subtype interface associated with that type, basic land subtypes implement `BasicLandType`, and shared sorcery subtypes also implement the corresponding instant subtype interface. `Card` exposes read-through properties for every `CardDefinition` field, and `Permanent` exposes read-through properties for every `Card` field. Card definition mana costs are nullable: `null` means the card has no mana cost, while an explicit empty list means a zero-cost spell and serializes as `manaCost = listOf()`. Player state tracks `landsPlayedThisTurn`, defaulting to 0 and serializing only when nonzero. Concrete model classes expose data-class-like `update` methods that return `this` when every supplied field is unchanged, and `serialize` methods that emit formatted Kotlin DSL code capable of rebuilding the model. Game serialization references the named card database through `availableCards = <cardDatabase.name>` rather than inlining definitions. Model classes are regular immutable classes except `PlayerAction` and most `ActionCommand` subtypes, which remain data classes. The model stores library, hand, stack, battlefield, and graveyard as separate typed player fields whose concrete types inherit from `Zone`; nonempty stack zones serialize as `deckCard(index)` references. A player action contains exactly one action command.
- `src/main/kotlin/com/ayaziangames/mtg/engine/`
  - Owns early Magic: the Gathering engine behavior and the current local `OracleDatabase` card set. The current engine advances through the full turn skeleton from beginning untap through ending cleanup, explicitly tracks `playerWithPriority` during priority windows, increments the active player modulo player count after cleanup, resets every player's `landsPlayedThisTurn` when the next turn starts, validates untap/draw/pass-priority/play/cast/tap/discard actions in their legal turn states, logs successful actions, moves discarded cards to graveyard, plays lands from hand onto the battlefield as untapped permanents only during main-phase active-player priority and only when that player has not already played a land this turn, casts payable non-land-type spells from hand onto the stack with a pending mana payment, requires the next action to tap exactly the untapped lands needed to pay the spell's mana cost, moves the paid spell from stack to battlefield, and uses a six-color mana pool so basic land types produce matching colored mana, non-basic lands produce colorless mana, and generic mana can be paid by any remaining mana. It marks a player lost when they draw from an empty library, assigns the remaining player a win when all others have lost, preserves object identity on no-op transitions, and rejects all actions once every player has a `winLossState`.
- `src/test/kotlin/com/ayaziangames/mtg/`
  - Keeps backend tests aligned with the production source pairs. DSL tests are split by `ActionDsl`, `CardDsl`, `CardDatabaseDsl`, `GameDsl`, and `GameStateDsl`, with shared DSL setup in `DslTestSupport.kt`. Model update tests are split by the corresponding model areas instead of using a single aggregate model test.

## Frontend Project

- `mtg/frontend/build.gradle.kts`
  - Applies the shared frontend Gradle convention.
  - Typechecks and tests the Magic: the Gathering frontend package with Gradle-managed Node/npm.
- `src/main/frontend/mtg-entry.tsx`
  - Exports `mtgGameEntry` through the package entrypoint for the app-owned frontend shell.
  - Owns a no-options create screen and a play screen whose only game action is ending the game.
  - Uses shared frontend API failure classification so expired sessions and server-down states surface consistently, and closes the Magic: the Gathering SSE stream on errors.

## Boundaries

Magic: the Gathering does not depend on other game modules. Platform owns only generic game runtime behavior; Magic: the Gathering owns its command semantics and UI.
