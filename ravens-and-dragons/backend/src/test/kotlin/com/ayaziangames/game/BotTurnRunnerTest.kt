package com.ayaziangames.game

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.bot.machine.*
import com.ayaziangames.game.bot.strategy.*
import com.ayaziangames.game.model.*
import com.ayaziangames.game.persistence.*
import com.ayaziangames.game.rules.*
import com.ayaziangames.game.session.*
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset

class BotTurnRunnerTest {

    @Test
    fun `bot responds by capturing both the moved piece and another exposed piece`() {
        val initial = storedGame(
            snapshot = GameRules.startGame("sherwood-rules").copy(
                board = mapOf("d4" to Piece.gold, "d3" to Piece.dragon, "d2" to Piece.raven,
                    "e3" to Piece.raven, "e5" to Piece.raven, "f4" to Piece.raven),
                activeSide = Side.dragons, positionKeys = emptyList()
            ), dragonsPlayerUserId = "player-one", ravensBotId = BotRegistry.randomBotId, explicitCaptures = true
        )
        val moved = GameCommandService(fixedClock()).applyCommand(initial,
            GameCommandRequest(0, "move-piece", origin = "d4", destination = "e4"), "player-one")
        val resolved = createRunner().runBotTurns(moved) { it }
        assertEquals(listOf("d3", "e4"), resolved.session.snapshot.turns.first().captureResponseSquares)
        assertEquals(GameLifecycle.finished, resolved.session.lifecycle)
        assertEquals("Ravens win", resolved.session.snapshot.turns.last().outcome)
    }

    @Test
    fun `bot captures exposed mover after a capture-free turn then takes its normal turn`() {
        val initial = storedGame(
            snapshot = GameRules.startGame("sherwood-rules").copy(
                board = linkedMapOf(
                    "b4" to Piece.raven, "c1" to Piece.dragon, "b5" to Piece.raven,
                    "c5" to Piece.dragon, "d5" to Piece.raven, "g7" to Piece.gold
                ),
                activeSide = Side.ravens,
                positionKeys = emptyList()
            ),
            ravensPlayerUserId = "player-one",
            dragonsBotId = BotRegistry.randomBotId,
            explicitCaptures = true
        )
        val committed = GameCommandService(fixedClock()).applyCommand(
            initial, GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1"), "player-one"
        )

        val resolved = createRunner().runBotTurns(committed) { it }

        assertEquals(2, resolved.session.snapshot.turns.size)
        assertEquals(CaptureResponse.captured, resolved.session.snapshot.turns.first().captureResponse)
        assertTrue(resolved.session.snapshot.board["b1"] != Piece.raven)
        assertEquals(UndoEntryKind.humanPlusBot, resolved.undoEntries.single().kind)
    }

    @Test
    fun `bot captures a pending mover then takes its normal turn`() {
        val initial = storedGame(
            snapshot = GameRules.startGame("sherwood-rules").copy(
                board = linkedMapOf(
                    "b4" to Piece.raven,
                    "c1" to Piece.dragon,
                    "b5" to Piece.raven,
                    "c5" to Piece.dragon,
                    "d5" to Piece.raven,
                    "g7" to Piece.gold
                ),
                activeSide = Side.ravens,
                positionKeys = emptyList()
            ),
            ravensPlayerUserId = "player-one",
            dragonsBotId = BotRegistry.randomBotId,
            explicitCaptures = true
        )
        val pending = GameCommandService(fixedClock()).applyCommand(
            initial,
            GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c5")),
            "player-one"
        )

        val resolved = createRunner().runBotTurns(pending) { it }

        assertEquals(2, resolved.session.snapshot.turns.size)
        assertEquals(CaptureResponse.captured, resolved.session.snapshot.turns.first().captureResponse)
        assertEquals(2, resolved.session.snapshot.board.values.count { it == Piece.dragon })
        assertTrue(resolved.session.snapshot.board["b1"] != Piece.raven)
        assertEquals(UndoEntryKind.humanPlusBot, resolved.undoEntries.single().kind)
    }

    @Test
    fun `runBotTurns applies a synchronous bot reply and groups undo`() {
        val runner = createRunner()
        val preExchange = storedGame(
            snapshot = GameRules.startGame("sherwood-rules").copy(
                phase = Phase.move,
                activeSide = Side.dragons
            ),
            dragonsPlayerUserId = "player-one",
            ravensBotId = BotRegistry.randomBotId
        )
        val humanMove = GameRules.getLegalMoves(preExchange.session.snapshot).first()
        val afterHumanMove = GameCommandService(fixedClock()).applyCommand(
            preExchange,
            GameCommandRequest(
                expectedVersion = preExchange.session.version,
                type = "move-piece",
                origin = humanMove.origin,
                destination = humanMove.destination
            ),
            "player-one"
        )
        val persistedGames = mutableListOf<StoredGame>()

        val result = runner.runBotTurns(afterHumanMove) { stored ->
            persistedGames += stored
            stored
        }

        assertSame(result, persistedGames.last())
        assertEquals(2, result.session.snapshot.turns.size)
        assertEquals(1, result.undoEntries.size)
        assertEquals(UndoEntryKind.humanPlusBot, result.undoEntries.single().kind)
    }

    @Test
    fun `runBotTurns exits without persisting when the game is finished`() {
        val runner = createRunner()
        val finished = storedGame(
            snapshot = GameRules.endGame(GameRules.startGame("sherwood-rules"), "Dragons win"),
            lifecycle = GameLifecycle.finished,
            dragonsPlayerUserId = "player-one",
            ravensBotId = BotRegistry.randomBotId
        )
        var persisted = false

        val result = runner.runBotTurns(finished) {
            persisted = true
            it
        }

        assertSame(finished, result)
        assertEquals(false, persisted)
    }

    @Test
    fun `runBotTurns exits without persisting when the bot side has no legal moves`() {
        val runner = createRunner()
        val noMoves = storedGame(
            snapshot = GameRules.startGame("sherwood-rules").copy(
                board = mapOf(
                    "e5" to Piece.gold,
                    "d5" to Piece.dragon,
                    "e4" to Piece.dragon
                ),
                phase = Phase.move,
                activeSide = Side.ravens,
                turns = emptyList()
            ).copy(
                positionKeys = emptyList()
            ),
            lifecycle = GameLifecycle.active,
            dragonsPlayerUserId = "player-one",
            ravensBotId = BotRegistry.randomBotId
        )
        var persisted = false

        val result = runner.runBotTurns(noMoves) {
            persisted = true
            it
        }

        assertSame(noMoves, result)
        assertEquals(false, persisted)
    }

    @Test
    fun `selectLegalMove falls back when a bot returns an illegal move`() {
        val runner = createRunner()
        val snapshot = GameRules.startGame("sherwood-rules")
        val legalMoves = GameRules.getLegalMoves(snapshot)

        val selectedMove = runner.selectLegalMove(
            snapshot,
            legalMoves,
            object : GameBotStrategy {
                override fun chooseMove(snapshot: GameSnapshot, legalMoves: List<LegalMove>): LegalMove =
                    LegalMove("d4", "d5")
            }
        )

        assertEquals(legalMoves.first(), selectedMove)
    }

    @Test
    fun `selectLegalMove falls back when a bot throws during search`() {
        val runner = createRunner()
        val snapshot = GameRules.startGame("sherwood-rules")
        val legalMoves = GameRules.getLegalMoves(snapshot)

        val selectedMove = runner.selectLegalMove(
            snapshot,
            legalMoves,
            object : GameBotStrategy {
                override fun chooseMove(snapshot: GameSnapshot, legalMoves: List<LegalMove>): LegalMove =
                    throw IllegalArgumentException("boom")
            }
        )

        assertEquals(legalMoves.first(), selectedMove)
    }

    private fun createRunner(clock: Clock = fixedClock()): BotTurnRunner =
        BotTurnRunner(GameCommandService(clock), BotRegistry(FixedRandomIndexSource()))

    private fun storedGame(
        snapshot: GameSnapshot,
        lifecycle: GameLifecycle = GameLifecycle.active,
        dragonsPlayerUserId: String? = null,
        ravensPlayerUserId: String? = null,
        dragonsBotId: String? = null,
        ravensBotId: String? = null,
        explicitCaptures: Boolean = false
    ): StoredGame = GameSessionFactory.createStoredGame(
        gameId = "bot-runner-game",
        snapshot = snapshot,
        undoEntries = emptyList(),
        version = 0,
        createdAt = fixedClock().instant(),
        updatedAt = fixedClock().instant(),
        lastAccessedAt = fixedClock().instant(),
        lifecycle = lifecycle,
        selectedRuleConfigurationId = snapshot.ruleConfigurationId,
        selectedStartingSide = Side.dragons,
        selectedBoardSize = snapshot.boardSize,
        explicitCaptures = explicitCaptures,
        dragonsPlayerUserId = dragonsPlayerUserId,
        ravensPlayerUserId = ravensPlayerUserId,
        dragonsBotId = dragonsBotId,
        ravensBotId = ravensBotId
    )

    private fun fixedClock(now: Instant = Instant.parse("2026-04-08T12:00:00Z")): Clock =
        Clock.fixed(now, ZoneOffset.UTC)

    private class FixedRandomIndexSource : RandomIndexSource {
        override fun nextInt(bound: Int): Int = 0
    }
}
