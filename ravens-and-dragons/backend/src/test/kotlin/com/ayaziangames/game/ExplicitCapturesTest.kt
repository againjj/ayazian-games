package com.ayaziangames.game

import com.ayaziangames.auth.ForbiddenActionException
import com.ayaziangames.game.model.*
import com.ayaziangames.game.persistence.GameJsonCodec
import com.ayaziangames.game.rules.GameRules
import com.ayaziangames.game.session.GameCommandService
import com.ayaziangames.game.session.GameSessionFactory
import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.time.Clock

class ExplicitCapturesTest {
    private val commands = GameCommandService(Clock.systemUTC())

    private fun game(board: Map<String, Piece>, activeSide: Side = Side.ravens) = GameSessionFactory.createFreshStoredGame(
        gameId = "explicit-captures-test",
        snapshot = GameRules.startGame("sherwood-rules").copy(
            board = board,
            activeSide = activeSide,
            positionKeys = emptyList()
        ),
        selectedRuleConfigurationId = "sherwood-rules",
        selectedStartingSide = Side.ravens,
        selectedBoardSize = 7,
        explicitCaptures = true
    )

    @Test
    fun `gold can leave the center after the reported opening only with explicit captures`() {
        var current = game(GameRules.startGame("sherwood-rules").board)
        for ((origin, destination) in listOf(
            "b4" to "b5", "c4" to "c2", "f4" to "f5", "d5" to "e5",
            "f5" to "f6", "e5" to "c5", "f6" to "g6", "c5" to "e5", "g6" to "g5"
        )) {
            current = commands.applyCommand(current,
                GameCommandRequest(current.session.version, "move-piece", origin = origin, destination = destination), null)
        }
        assertThrows<IllegalArgumentException> { GameRules.movePiece(current.session.snapshot, "d4", "c4") }
        val moved = commands.applyCommand(current,
            GameCommandRequest(current.session.version, "move-piece", origin = "d4", destination = "c4"), null)
        assertEquals(Piece.gold, moved.session.snapshot.board["c4"])
        assertEquals(Piece.dragon, moved.session.snapshot.board["d3"])
        assertEquals(Piece.raven, moved.session.snapshot.board["d2"])
        val captured = commands.applyCommand(moved,
            GameCommandRequest(moved.session.version, "respond-capture", capturedSquares = listOf("d3")), null)
        assertFalse(captured.session.snapshot.board.containsKey("d3"))
        assertEquals(Side.ravens, captured.session.snapshot.activeSide)
    }

    private fun doublyExposedGame() = game(mapOf(
        "d4" to Piece.gold, "d3" to Piece.dragon, "d2" to Piece.raven,
        "e3" to Piece.raven, "e5" to Piece.raven, "f4" to Piece.raven,
        "b5" to Piece.dragon, "c5" to Piece.raven, "d5" to Piece.dragon
    ), activeSide = Side.dragons)

    @Test
    fun `a move can expose both the mover and another friendly piece with optional captures`() {
        for (marked in listOf(emptyList(), listOf("c5"))) {
            val initial = doublyExposedGame()
            assertThrows<IllegalArgumentException> { GameRules.movePiece(initial.session.snapshot, "d4", "e4") }
            val moved = commands.applyCommand(initial,
                GameCommandRequest(0, "move-piece", origin = "d4", destination = "e4", capturedSquares = marked), null)
            assertEquals(if (marked.isEmpty()) Phase.move else Phase.response, moved.session.snapshot.phase)
            assertEquals(Piece.gold, moved.session.snapshot.board["e4"])
            assertEquals(Piece.dragon, moved.session.snapshot.board["d3"])
            val captured = commands.applyCommand(moved,
                GameCommandRequest(1, "respond-capture", capturedSquares = listOf("d3", "e4")), null)
            assertFalse(captured.session.snapshot.board.containsKey("d3"))
            assertFalse(captured.session.snapshot.board.containsKey("e4"))
            assertEquals(Piece.raven, captured.session.snapshot.board["c5"])
            assertEquals(listOf("d3", "e4"), captured.session.snapshot.turns.first().captureResponseSquares)
            assertEquals("Ravens win", captured.session.snapshot.turns.last().outcome)
            val undone = commands.applyCommand(captured, GameCommandRequest(2, "undo"), null)
            assertEquals(initial.session.snapshot.board, undone.session.snapshot.board)
        }
    }

    @Test
    fun `response capture lists must be nonempty distinct legal squares and cannot include a move`() {
        val moved = commands.applyCommand(doublyExposedGame(),
            GameCommandRequest(0, "move-piece", origin = "d4", destination = "e4"), null)
        for (squares in listOf(emptyList(), listOf("d3", "d3"), listOf("a2"), listOf("d2"), listOf("d3", "a2"))) {
            assertThrows<IllegalArgumentException> {
                commands.applyCommand(moved, GameCommandRequest(1, "respond-capture", capturedSquares = squares), null)
            }
        }
        assertThrows<InvalidCommandException> {
            commands.applyCommand(moved, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("z9")), null)
        }
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(moved, GameCommandRequest(1, "respond-capture", origin = "d2", destination = "c2",
                capturedSquares = listOf("d3", "e4")), null)
        }
        for (square in listOf("d3", "e4")) {
            val captured = commands.applyCommand(moved,
                GameCommandRequest(1, "respond-capture", capturedSquares = listOf(square)), null)
            assertFalse(captured.session.snapshot.board.containsKey(square))
            assertTrue(captured.session.snapshot.board.containsKey(if (square == "d3") "e4" else "d3"))
        }
    }

    @Test
    fun `a response to exposure of another piece cancels marked captures and leaves the responder to move`() {
        val initial = game(
            doublyExposedGame().session.snapshot.board - listOf("e3", "e5", "f4"), activeSide = Side.dragons
        )
        val pending = commands.applyCommand(initial,
            GameCommandRequest(0, "move-piece", origin = "d4", destination = "e4", capturedSquares = listOf("c5")), null)
        assertEquals(Phase.response, pending.session.snapshot.phase)
        assertEquals(listOf("d3"), GameRules.captureResponseSquares(pending.session.snapshot))
        val captured = commands.applyCommand(pending,
            GameCommandRequest(1, "respond-capture", capturedSquares = listOf("d3")), null)
        assertEquals(Piece.raven, captured.session.snapshot.board["c5"])
        assertEquals(Piece.gold, captured.session.snapshot.board["e4"])
        assertFalse(captured.session.snapshot.board.containsKey("d3"))
        assertEquals(Side.ravens, captured.session.snapshot.activeSide)
        assertEquals(Phase.move, captured.session.snapshot.phase)
        assertTrue(GameRules.captureResponseSquares(captured.session.snapshot).isEmpty())
        assertEquals(listOf("d3"), captured.session.snapshot.turns.last().captureResponseSquares)

        val declined = commands.applyCommand(pending,
            GameCommandRequest(1, "respond-decline", origin = "d2", destination = "c2"), null)
        assertFalse(declined.session.snapshot.board.containsKey("c5"))
        assertEquals(Piece.raven, declined.session.snapshot.board["d2"])
        assertEquals(Piece.dragon, declined.session.snapshot.board["d3"])
        assertEquals(CaptureResponse.declined, declined.session.snapshot.turns.last().captureResponse)
    }

    @Test
    fun `response capture history round trips with all captured squares`() {
        val moved = commands.applyCommand(doublyExposedGame(),
            GameCommandRequest(0, "move-piece", origin = "d4", destination = "e4"), null)
        val captured = commands.applyCommand(moved,
            GameCommandRequest(1, "respond-capture", capturedSquares = listOf("d3", "e4")), null).session.snapshot
        val mapper = jacksonObjectMapper()
        val codec = GameJsonCodec(mapper)
        assertEquals(captured, codec.readSnapshot(codec.writeSnapshot(captured)))
    }

    @Test
    fun `capture response is unavailable without an unresolved opponent move`() {
        val base = doublyExposedGame().session.snapshot
        val move = TurnRecord(TurnType.move, from = "d4", to = "e4")
        val board = base.board - "d4" + ("e4" to Piece.gold)
        for (snapshot in listOf(
            base,
            base.copy(phase = Phase.none, turns = listOf(move)),
            base.copy(phase = Phase.capture, turns = listOf(move)),
            base.copy(phase = Phase.response, pendingMove = null),
            base.copy(board = board, activeSide = Side.dragons, turns = listOf(move)),
            base.copy(board = board, activeSide = Side.ravens, turns = listOf(move.copy(to = "a2"))),
            base.copy(board = board, activeSide = Side.ravens, turns = listOf(move.copy(type = TurnType.gameOver))),
            base.copy(board = board, activeSide = Side.ravens, turns = listOf(move.copy(capturedSquares = listOf("c5")))),
            base.copy(board = board, activeSide = Side.ravens, turns = listOf(move.copy(captureResponse = CaptureResponse.declined)))
        )) {
            assertTrue(GameRules.captureResponseSquares(snapshot).isEmpty())
        }
        val automatic = doublyExposedGame().let { it.copy(session = it.session.copy(explicitCaptures = false)) }
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(automatic, GameCommandRequest(0, "respond-capture", capturedSquares = listOf("d3")), null)
        }
    }

    private fun riskyGame() = game(linkedMapOf(
        "b4" to Piece.raven,
        "c1" to Piece.dragon,
        "b5" to Piece.raven,
        "c5" to Piece.dragon,
        "d5" to Piece.raven,
        "g7" to Piece.gold
    ))

    private fun pendingGame() = commands.applyCommand(
        riskyGame(),
        GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c5")),
        null
    )

    @Test
    fun `explicit capture can leave another legal capture on the board`() {
        val initial = game(linkedMapOf(
            "a4" to Piece.raven,
            "c4" to Piece.dragon,
            "b5" to Piece.raven,
            "c5" to Piece.dragon,
            "d5" to Piece.raven,
            "g7" to Piece.gold
        ))
        val moved = commands.applyCommand(
            initial,
            GameCommandRequest(0, "move-piece", origin = "a4", destination = "b4", capturedSquares = listOf("c4")),
            null
        ).session.snapshot

        assertFalse(moved.board.containsKey("c4"))
        assertEquals(Piece.dragon, moved.board["c5"])
        assertEquals(listOf("c4"), moved.turns.last().capturedSquares)
        assertEquals(Side.dragons, moved.activeSide)
    }

    @Test
    fun `explicit capture may skip every legal capture`() {
        val moved = commands.applyCommand(
            game(mapOf("a4" to Piece.raven, "c4" to Piece.dragon, "g7" to Piece.gold)),
            GameCommandRequest(0, "move-piece", origin = "a4", destination = "b4"),
            null
        ).session.snapshot

        assertEquals(Phase.move, moved.phase)
        assertEquals(Side.dragons, moved.activeSide)
        assertEquals(Piece.dragon, moved.board["c4"])
        assertTrue(moved.turns.last().capturedSquares.isEmpty())
    }

    @Test
    fun `risky move holds selected captures until the response`() {
        val pending = pendingGame().session.snapshot

        assertEquals(Phase.response, pending.phase)
        assertEquals(Side.dragons, pending.activeSide)
        assertEquals(Piece.raven, pending.board["b1"])
        assertEquals(Piece.dragon, pending.board["c5"])
        assertEquals(listOf("c5"), pending.pendingMove?.capturedSquares)
        assertTrue(pending.turns.isEmpty())
    }

    @Test
    fun `explicit captures permits moving between two enemy pieces`() {
        val moved = commands.applyCommand(
            game(mapOf(
                "b3" to Piece.raven,
                "c2" to Piece.dragon,
                "c4" to Piece.dragon,
                "g7" to Piece.gold
            )),
            GameCommandRequest(0, "move-piece", origin = "b3", destination = "c3"),
            null
        ).session.snapshot

        assertEquals(Phase.move, moved.phase)
        assertEquals(Side.dragons, moved.activeSide)
        assertNull(moved.pendingMove)
        assertEquals("c3", moved.turns.last().to)
        assertEquals(Piece.raven, moved.board["c3"])
    }

    @Test
    fun `exposed mover still awaits response when its marked capture would remove an attacker`() {
        val pending = commands.applyCommand(
            game(mapOf(
                "b4" to Piece.raven,
                "c1" to Piece.dragon,
                "d1" to Piece.raven,
                "g7" to Piece.gold
            )),
            GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c1")),
            null
        )

        assertEquals(Phase.response, pending.session.snapshot.phase)
        assertEquals(Piece.dragon, pending.session.snapshot.board["c1"])
        val capturedMover = commands.applyCommand(
            pending, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), null
        )
        assertEquals(Piece.dragon, capturedMover.session.snapshot.board["c1"])
        assertFalse(capturedMover.session.snapshot.board.containsKey("b1"))
    }

    @Test
    fun `capturing the moved piece clears marked captures and leaves responder to move`() {
        val resolved = commands.applyCommand(
            pendingGame(), GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), null
        ).session.snapshot

        assertEquals(Phase.move, resolved.phase)
        assertEquals(Side.dragons, resolved.activeSide)
        assertFalse(resolved.board.containsKey("b1"))
        assertEquals(Piece.dragon, resolved.board["c5"])
        assertTrue(resolved.turns.last().capturedSquares.isEmpty())
        assertEquals(CaptureResponse.captured, resolved.turns.last().captureResponse)
        assertNull(resolved.pendingMove)
    }

    @Test
    fun `declined move is discarded and responder keeps the turn on the updated board`() {
        val resolved = commands.applyCommand(
            pendingGame(), GameCommandRequest(1, "respond-decline", origin = "c1", destination = "c2"), null
        ).session.snapshot

        assertEquals(Phase.move, resolved.phase)
        assertEquals(Side.dragons, resolved.activeSide)
        assertEquals(Piece.dragon, resolved.board["c1"])
        assertFalse(resolved.board.containsKey("c2"))
        assertFalse(resolved.board.containsKey("c5"))
        assertEquals(Piece.raven, resolved.board["b1"])
        assertEquals(listOf("c5"), resolved.turns.last().capturedSquares)
        assertEquals(CaptureResponse.declined, resolved.turns.last().captureResponse)
    }

    @Test
    fun `risky move without marked captures commits before the opponent acts`() {
        val pending = commands.applyCommand(
            riskyGame(), GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1"), null
        )
        assertEquals(Phase.move, pending.session.snapshot.phase)
        assertNull(pending.session.snapshot.pendingMove)
        assertEquals(1, pending.session.snapshot.turns.size)
        assertEquals(Side.dragons, pending.session.snapshot.activeSide)

        val resolvedGame = commands.applyCommand(
            pending, GameCommandRequest(1, "move-piece", origin = "c1", destination = "c2"), null
        )
        val resolved = resolvedGame.session.snapshot

        assertEquals(Phase.move, resolved.phase)
        assertEquals(Side.ravens, resolved.activeSide)
        assertEquals(Piece.dragon, resolved.board["c2"])
        assertFalse(resolved.board.containsKey("c1"))
        assertEquals(Piece.dragon, resolved.board["c5"])
        assertEquals(2, resolved.turns.size)
        assertNull(resolved.turns.first().captureResponse)
        val undone = commands.applyCommand(resolvedGame, GameCommandRequest(2, "undo"), null).session.snapshot
        assertEquals(Piece.dragon, undone.board["c1"])
        assertFalse(undone.board.containsKey("c2"))
        assertEquals(Side.dragons, undone.activeSide)
        assertEquals(1, undone.turns.size)
    }

    @Test
    fun `opponent can capture exposed mover after its capture-free turn committed`() {
        val committed = commands.applyCommand(
            riskyGame(), GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1"), null
        )
        val captured = commands.applyCommand(
            committed, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), null
        ).session.snapshot

        assertEquals(Phase.move, captured.phase)
        assertEquals(Side.dragons, captured.activeSide)
        assertFalse(captured.board.containsKey("b1"))
        assertEquals(CaptureResponse.captured, captured.turns.last().captureResponse)
        assertNull(captured.pendingMove)
    }

    @Test
    fun `capture response remains available when the opponent has no legal move`() {
        val initial = game(mapOf(
            "b4" to Piece.raven, "c1" to Piece.dragon, "d1" to Piece.raven,
            "c2" to Piece.raven, "g7" to Piece.gold, "f7" to Piece.raven, "g6" to Piece.raven
        ))
        val committed = commands.applyCommand(
            initial, GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1"), null
        )

        assertEquals(Phase.move, committed.session.snapshot.phase)
        assertTrue("b1" in GameRules.captureResponseSquares(committed.session.snapshot))
        val captured = commands.applyCommand(
            committed, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), null
        ).session.snapshot
        assertFalse(captured.board.containsKey("b1"))
    }

    @Test
    fun `declining a marked gold capture ends the game after the response`() {
        val pending = commands.applyCommand(
            game(mapOf(
                "b4" to Piece.raven,
                "c1" to Piece.dragon,
                "b5" to Piece.raven,
                "c5" to Piece.gold,
                "d5" to Piece.raven
            )),
            GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c5")),
            null
        )
        assertEquals(GameLifecycle.active, pending.session.lifecycle)

        val resolved = commands.applyCommand(
            pending, GameCommandRequest(1, "respond-decline", origin = "c1", destination = "c2"), null
        )

        assertEquals(GameLifecycle.finished, resolved.session.lifecycle)
        assertEquals("Ravens win", resolved.session.snapshot.turns.last().outcome)
    }

    @Test
    fun `undo restores the position before a pending or resolved response`() {
        val pending = pendingGame()
        val undonePending = commands.applyCommand(pending, GameCommandRequest(1, "undo"), null).session.snapshot
        assertEquals(Piece.raven, undonePending.board["b4"])
        assertFalse(undonePending.board.containsKey("b1"))
        assertEquals(Side.ravens, undonePending.activeSide)

        val resolved = commands.applyCommand(
            pending, GameCommandRequest(1, "respond-decline", origin = "c1", destination = "c2"), null
        )
        val undoneResolved = commands.applyCommand(resolved, GameCommandRequest(2, "undo"), null).session.snapshot
        assertEquals(undonePending.board, undoneResolved.board)
        assertEquals(undonePending.activeSide, undoneResolved.activeSide)
    }

    @Test
    fun `response rejects unrelated captures and invalid proposed moves`() {
        val pending = pendingGame()
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(pending, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("c5")), null)
        }
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(pending, GameCommandRequest(1, "respond-decline", origin = "c1", destination = "c5"), null)
        }
    }

    @Test
    fun `response move cannot also capture the moved piece`() {
        val committed = commands.applyCommand(
            riskyGame(), GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1"), null
        )
        for ((game, types) in listOf(
            pendingGame() to listOf("move-piece", "respond-decline"),
            committed to listOf("move-piece")
        )) {
            for (type in types) {
                val error = assertThrows<IllegalArgumentException> {
                    commands.applyCommand(
                        game,
                        GameCommandRequest(
                            expectedVersion = 1,
                            type = type,
                            origin = "g7",
                            destination = "g6",
                            capturedSquares = listOf("b1")
                        ),
                        null
                    )
                }
                assertEquals("Exposed pieces cannot be captured while making a response move.", error.message)
            }
        }
    }

    @Test
    fun `capture response rejects moves and single-square commands`() {
        for (command in listOf(
            GameCommandRequest(1, "respond-capture", square = "b1"),
            GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1"), origin = "g7", destination = "g6"),
            GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1"), destination = "g6"),
            GameCommandRequest(1, "respond-capture", square = "b1", capturedSquares = listOf("b1"))
        )) {
            val error = assertThrows<IllegalArgumentException> {
                commands.applyCommand(pendingGame(), command, null)
            }
            assertEquals("A capture response must use capturedSquares without a move or square.", error.message)
        }
    }

    @Test
    fun `response move cannot select the moved piece as a separate capture`() {
        val error = assertThrows<IllegalArgumentException> {
            commands.applyCommand(
                pendingGame(),
                GameCommandRequest(1, "move-piece", square = "b1", origin = "g7", destination = "g6"),
                null
            )
        }
        assertEquals("A response move cannot select a capture square.", error.message)
    }

    @Test
    fun `only the responding player may end a pending response`() {
        val pending = pendingGame()
        val seated = pending.copy(session = pending.session.copy(
            ravensPlayerUserId = "first",
            dragonsPlayerUserId = "second"
        ))

        assertThrows<ForbiddenActionException> {
            commands.applyCommand(seated, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), "first")
        }
        val resolved = commands.applyCommand(seated, GameCommandRequest(1, "respond-capture", capturedSquares = listOf("b1")), "second")
        assertEquals(CaptureResponse.captured, resolved.session.snapshot.turns.last().captureResponse)
    }

    @Test
    fun `marked squares must be distinct legal captures`() {
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(riskyGame(),
                GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c5", "c5")),
                null)
        }
        assertThrows<IllegalArgumentException> {
            commands.applyCommand(riskyGame(),
                GameCommandRequest(0, "move-piece", origin = "b4", destination = "b1", capturedSquares = listOf("c1")),
                null)
        }
    }
}
