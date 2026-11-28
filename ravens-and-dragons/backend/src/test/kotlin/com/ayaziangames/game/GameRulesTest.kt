package com.ayaziangames.game

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.bot.machine.*
import com.ayaziangames.game.bot.strategy.*
import com.ayaziangames.game.model.*
import com.ayaziangames.game.persistence.*
import com.ayaziangames.game.rules.*
import com.ayaziangames.game.session.*
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class GameRulesTest {

    @Test
    fun `initial snapshot starts with no game and an empty board`() {
        val snapshot = GameRules.createInitialSnapshot()

        assertEquals(Phase.none, snapshot.phase)
        assertEquals(Side.dragons, snapshot.activeSide)
        assertTrue(snapshot.board.isEmpty())
        assertEquals(emptyList<TurnRecord>(), snapshot.turns)
        assertEquals(GameRules.freePlayRuleConfigurationId, snapshot.ruleConfigurationId)
    }

    @Test
    fun `free play start game enters move with a cleared board and history`() {
        val snapshot = GameRules.startGame()

        assertEquals(Phase.move, snapshot.phase)
        assertTrue(snapshot.board.isEmpty())
        assertEquals(emptyList<TurnRecord>(), snapshot.turns)
        assertEquals(GameRules.freePlayRuleConfigurationId, snapshot.ruleConfigurationId)
    }

    @Test
    fun `free play rules do not claim dragons always move first`() {
        val freePlaySummary = GameRules.availableRuleConfigurations()
            .first { it.id == GameRules.freePlayRuleConfigurationId }

        val turnsParagraphs = freePlaySummary.descriptionSections
            .first { it.heading == "Turns" }
            .paragraphs

        assertFalse(turnsParagraphs.any { it.contains("Dragons move first.") })
    }

    @Test
    fun `only retained rule configurations are available`() {
        assertEquals(
            listOf("free-play", "sherwood-rules", "sherwood-x-9"),
            GameRules.availableRuleConfigurations().map { it.id }
        )
    }

    @Test
    fun `free play supports only the retained board sizes`() {
        listOf(5, 7, 9, 11).forEach { boardSize ->
            GameRules.validateBoardSize(boardSize)
            assertTrue(BoardCoordinates.isValidBoardSize(boardSize))
        }

        listOf(3, 6, 13, 26).forEach { boardSize ->
            assertFalse(BoardCoordinates.isValidBoardSize(boardSize))
            org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
                GameRules.validateBoardSize(boardSize)
            }
        }
    }

    @Test
    fun `free play move enters capture when an opposing piece exists`() {
        val moved = GameRules.movePiece(
            GameRules.startGame(
                initialBoard = linkedMapOf(
                    "d4" to Piece.gold,
                    "a1" to Piece.dragon,
                    "b2" to Piece.raven
                )
            ),
            "a1",
            "a2"
        )

        assertEquals(Phase.capture, moved.phase)
        assertEquals(Side.dragons, moved.activeSide)
        assertEquals(listOf("b2"), GameRules.getCapturableSquares(moved))
        assertEquals(TurnRecord(type = TurnType.move, from = "a1", to = "a2"), moved.pendingMove)
    }

    @Test
    fun `free play move commits immediately when nothing is capturable`() {
        val moved = GameRules.movePiece(
            GameRules.startGame(
                initialBoard = linkedMapOf(
                    "d4" to Piece.gold,
                    "a1" to Piece.dragon
                )
            ),
            "a1",
            "a2"
        )

        assertEquals(Phase.move, moved.phase)
        assertEquals(Side.ravens, moved.activeSide)
        assertNull(moved.pendingMove)
        assertEquals(
            listOf(TurnRecord(type = TurnType.move, from = "a1", to = "a2")),
            moved.turns
        )
    }

    @Test
    fun `free play allows multiple captures before the move is committed`() {
        val firstCapture = GameRules.capturePiece(
            createFreePlayCaptureSnapshot(),
            "b2"
        )
        val secondCapture = GameRules.capturePiece(firstCapture, "c2")
        val committed = GameRules.commitTurn(secondCapture)

        assertFalse(firstCapture.board.containsKey("b2"))
        assertEquals(Phase.capture, firstCapture.phase)
        assertEquals(Side.dragons, firstCapture.activeSide)
        assertEquals(listOf("b2"), firstCapture.pendingMove?.capturedSquares)
        assertTrue(firstCapture.turns.isEmpty())
        assertFalse(secondCapture.board.containsKey("c2"))
        assertEquals(listOf("b2", "c2"), secondCapture.pendingMove?.capturedSquares)
        assertEquals(Phase.move, committed.phase)
        assertEquals(Side.ravens, committed.activeSide)
        assertEquals(
            listOf(TurnRecord(type = TurnType.move, from = "a1", to = "a2", capturedSquares = listOf("b2", "c2"))),
            committed.turns
        )
    }

    @Test
    fun `free play skip capture commits the turn`() {
        val committed = GameRules.commitTurn(createFreePlayCaptureSnapshot())

        assertEquals(Phase.move, committed.phase)
        assertEquals(Side.ravens, committed.activeSide)
        assertEquals(
            listOf(TurnRecord(type = TurnType.move, from = "a1", to = "a2")),
            committed.turns
        )
    }

    @Test
    fun `end game preserves the board and appends game over`() {
        val ended = GameRules.endGame(
            createSnapshot(
                board = linkedMapOf(
                    "a2" to Piece.dragon,
                    "b2" to Piece.raven
                ),
                phase = Phase.move,
                activeSide = Side.ravens,
                pendingMove = TurnRecord(type = TurnType.move, from = "a1", to = "a2"),
                turns = listOf(TurnRecord(type = TurnType.move, from = "a1", to = "a2"))
            ),
            "Dragons win"
        )

        assertEquals(Phase.none, ended.phase)
        assertEquals(linkedMapOf("a2" to Piece.dragon, "b2" to Piece.raven), ended.board)
        assertNull(ended.pendingMove)
        assertEquals(
            listOf(
                TurnRecord(type = TurnType.move, from = "a1", to = "a2"),
                TurnRecord(type = TurnType.gameOver, outcome = "Dragons win")
            ),
            ended.turns
        )
    }

    @Test
    fun `sherwood rules start from the published setup with ravens to move`() {
        val snapshot = GameRules.startGame("sherwood-rules")

        assertEquals(Phase.move, snapshot.phase)
        assertEquals(Side.ravens, snapshot.activeSide)
        assertEquals(Piece.gold, snapshot.board["d4"])
        assertEquals(Piece.dragon, snapshot.board["d5"])
        assertEquals(Piece.raven, snapshot.board["d7"])
        assertEquals(1, snapshot.positionKeys.size)
    }

    @Test
    fun `board coordinate helpers reuse stable square identities across repeated lookups`() {
        assertTrue(BoardCoordinates.isValidSquare("g7", 7))
        assertFalse(BoardCoordinates.isValidSquare("h7", 7))
        assertEquals(listOf("d2", "d3"), BoardCoordinates.pathBetween("d1", "d4", 7))
        assertTrue(BoardCoordinates.isOrthogonallyAdjacent("d4", "d5", 7))
        assertFalse(BoardCoordinates.isOrthogonallyAdjacent("d4", "e5", 7))
        assertTrue(BoardCoordinates.neighbors("d4", 7).all { square -> square === BoardCoordinates.allSquares(7).first { it == square } })
    }

    @Test
    fun `sherwood x 9 starts from the shifted setup on a 9x9 board with ravens to move`() {
        val snapshot = GameRules.startGame("sherwood-x-9")

        assertEquals(Phase.move, snapshot.phase)
        assertEquals(Side.ravens, snapshot.activeSide)
        assertEquals(9, snapshot.boardSize)
        assertEquals("e5", snapshot.specialSquare)
        assertEquals(Piece.gold, snapshot.board["e5"])
        assertEquals(Piece.dragon, snapshot.board["e6"])
        assertEquals(Piece.dragon, snapshot.board["d5"])
        assertEquals(Piece.dragon, snapshot.board["f5"])
        assertEquals(Piece.dragon, snapshot.board["e4"])
        assertEquals(Piece.raven, snapshot.board["e8"])
        assertEquals(Piece.raven, snapshot.board["e7"])
        assertEquals(Piece.raven, snapshot.board["b5"])
        assertEquals(Piece.raven, snapshot.board["c5"])
        assertEquals(Piece.raven, snapshot.board["g5"])
        assertEquals(Piece.raven, snapshot.board["h5"])
        assertEquals(Piece.raven, snapshot.board["e3"])
        assertEquals(Piece.raven, snapshot.board["e2"])
        assertEquals(1, snapshot.positionKeys.size)
    }

    @Test
    fun `sherwood captures a dragon against the empty center`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "c4" to Piece.dragon,
                    "a4" to Piece.raven,
                    "g7" to Piece.gold
                ),
                activeSide = Side.ravens,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf("sherwood-rules|ravens|a4:raven,c4:dragon,g7:gold")
            ),
            "a4",
            "b4"
        )

        assertFalse(moved.board.containsKey("c4"))
        assertEquals(listOf("c4"), moved.turns.first().capturedSquares)
        assertEquals(Side.dragons, moved.activeSide)
    }

    @Test
    fun `sherwood rejects moves that leave the moved piece captured`() {
        val exception = org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
            GameRules.movePiece(
                createSnapshot(
                    board = linkedMapOf(
                        "b4" to Piece.raven,
                        "c1" to Piece.dragon,
                        "g7" to Piece.gold
                    ),
                    activeSide = Side.ravens,
                    ruleConfigurationId = "sherwood-rules"
                ),
                "b4",
                "b1"
            )
        }

        assertEquals("You may not move so that your piece is captured.", exception.message)
    }

    @Test
    fun `sherwood rejects moves that are self captures even when they also capture an enemy`() {
        val exception = org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
            GameRules.movePiece(
                createSnapshot(
                    board = linkedMapOf(
                        "d6" to Piece.raven,
                        "f6" to Piece.raven,
                        "c5" to Piece.dragon,
                        "e5" to Piece.dragon,
                        "g5" to Piece.raven,
                        "a4" to Piece.raven,
                        "e4" to Piece.gold,
                        "c3" to Piece.dragon,
                        "e3" to Piece.raven,
                        "f3" to Piece.raven,
                        "b2" to Piece.raven,
                        "d2" to Piece.dragon,
                        "d1" to Piece.raven
                    ),
                    activeSide = Side.ravens,
                    ruleConfigurationId = "sherwood-rules"
                ),
                "e3",
                "d3"
            )
        }

        assertEquals("You may not move so that your piece is captured.", exception.message)
    }

    @Test
    fun `sherwood rejects moves that cause other friendly pieces to be captured`() {
        val exception = org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
            GameRules.movePiece(
                createSnapshot(
                    board = linkedMapOf(
                        "d7" to Piece.raven,
                        "f7" to Piece.raven,
                        "d6" to Piece.raven,
                        "d5" to Piece.dragon,
                        "a4" to Piece.raven,
                        "b4" to Piece.raven,
                        "c4" to Piece.dragon,
                        "d4" to Piece.gold,
                        "f4" to Piece.dragon,
                        "d3" to Piece.dragon,
                        "e2" to Piece.raven,
                        "d1" to Piece.raven
                    ),
                    activeSide = Side.dragons,
                    ruleConfigurationId = "sherwood-rules"
                ),
                "d4",
                "e4"
            )
        }

        assertEquals("You may not move so that your piece is captured.", exception.message)
    }

    @Test
    fun `sherwood rules reject multi-square gold moves`() {
        val exception = org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
            GameRules.movePiece(
                createSnapshot(
                    board = linkedMapOf(
                        "d5" to Piece.gold,
                        "a7" to Piece.raven
                    ),
                    activeSide = Side.dragons,
                    ruleConfigurationId = "sherwood-rules"
                ),
                "d5",
                "d7"
            )
        }

        assertEquals("The gold may move only one square at a time.", exception.message)
    }

    @Test
    fun `sherwood rules allow one-square gold moves`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "d5" to Piece.gold,
                    "a7" to Piece.raven
                ),
                activeSide = Side.dragons,
                ruleConfigurationId = "sherwood-rules"
            ),
            "d5",
            "e5"
        )

        assertFalse(moved.board.containsKey("d5"))
        assertEquals(Piece.gold, moved.board["e5"])
        assertEquals(Side.ravens, moved.activeSide)
        assertEquals(listOf(TurnRecord(type = TurnType.move, from = "d5", to = "e5")), moved.turns)
    }

    @Test
    fun `sherwood x 9 rejects multi-square gold moves`() {
        val exception = org.junit.jupiter.api.assertThrows<IllegalArgumentException> {
            GameRules.movePiece(
                createSnapshot(
                    board = linkedMapOf(
                        "e6" to Piece.gold,
                        "a9" to Piece.raven
                    ),
                    boardSize = 9,
                    specialSquare = "e5",
                    activeSide = Side.dragons,
                    ruleConfigurationId = "sherwood-x-9"
                ),
                "e6",
                "e9"
            )
        }

        assertEquals("The gold may move only one square at a time.", exception.message)
    }

    @Test
    fun `sherwood rules keep the game going after dragons move f3 to f4 in the pictured position`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "d7" to Piece.raven,
                    "d6" to Piece.raven,
                    "d5" to Piece.dragon,
                    "f5" to Piece.raven,
                    "a4" to Piece.raven,
                    "b4" to Piece.raven,
                    "c4" to Piece.dragon,
                    "d4" to Piece.gold,
                    "g4" to Piece.raven,
                    "d3" to Piece.dragon,
                    "f3" to Piece.dragon,
                    "d2" to Piece.raven,
                    "d1" to Piece.raven
                ),
                activeSide = Side.dragons,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf(
                    "sherwood-rules|dragons|a4:raven,b4:raven,c4:dragon,d1:raven,d2:raven,d3:dragon,d4:gold,d5:dragon,d6:raven,d7:raven,f3:dragon,f5:raven,g4:raven"
                )
            ),
            "f3",
            "f4"
        )

        assertEquals(Phase.move, moved.phase)
        assertEquals(Side.ravens, moved.activeSide)
        assertEquals(
            listOf(TurnRecord(type = TurnType.move, from = "f3", to = "f4")),
            moved.turns
        )
    }

    @Test
    fun `sherwood is a draw when the resulting position repeats`() {
        val repeatedKey = "sherwood-rules|dragons|b4:raven,g7:gold"
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "a4" to Piece.raven,
                    "g7" to Piece.gold
                ),
                activeSide = Side.ravens,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf(repeatedKey)
            ),
            "a4",
            "b4"
        )

        assertEquals(Phase.none, moved.phase)
        assertEquals("Draw by repetition", moved.turns.last().outcome)
    }

    @Test
    fun `sherwood reports a draw when the next side has no legal move`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "g7" to Piece.gold,
                    "b2" to Piece.dragon,
                    "c2" to Piece.dragon,
                    "d1" to Piece.dragon,
                    "f3" to Piece.dragon,
                    "b1" to Piece.raven,
                    "c1" to Piece.raven
                ),
                activeSide = Side.dragons,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf(
                    "sherwood-rules|dragons|b1:raven,b2:dragon,c1:raven,c2:dragon,d1:dragon,f3:dragon,g7:gold"
                )
            ),
            "f3",
            "f4"
        )

        assertEquals(Phase.none, moved.phase)
        assertEquals("Draw by no legal move", moved.turns.last().outcome)
    }

    @Test
    fun `sherwood awards ravens win when gold is captured even if dragons then have no legal move`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "d7" to Piece.raven,
                    "b6" to Piece.raven,
                    "b5" to Piece.raven,
                    "c5" to Piece.gold,
                    "f5" to Piece.raven,
                    "b2" to Piece.raven,
                    "f2" to Piece.raven,
                    "d1" to Piece.raven
                ),
                activeSide = Side.ravens,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf(
                    "sherwood-rules|ravens|b2:raven,b5:raven,b6:raven,c5:gold,d1:raven,d7:raven,f2:raven,f5:raven"
                )
            ),
            "f5",
            "d5"
        )

        assertEquals(Phase.none, moved.phase)
        assertFalse(moved.board.containsKey("c5"))
        assertEquals(listOf("c5"), moved.turns.first().capturedSquares)
        assertEquals("Ravens win", moved.turns.last().outcome)
    }

    @Test
    fun `sherwood awards dragons win when last raven is captured even if next side would otherwise draw`() {
        val moved = GameRules.movePiece(
            createSnapshot(
                board = linkedMapOf(
                    "c1" to Piece.dragon,
                    "b2" to Piece.dragon,
                    "f3" to Piece.dragon,
                    "b1" to Piece.raven,
                    "g7" to Piece.gold
                ),
                activeSide = Side.dragons,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf(
                    "sherwood-rules|dragons|b1:raven,b2:dragon,c1:dragon,f3:dragon,g7:gold"
                )
            ),
            "f3",
            "f4"
        )

        assertEquals(Phase.none, moved.phase)
        assertFalse(moved.board.containsKey("b1"))
        assertEquals(listOf("b1"), moved.turns.first().capturedSquares)
        assertEquals("Dragons win", moved.turns.last().outcome)
    }

    @Test
    fun `sherwood legal moves enumerate only orthogonal unobstructed moves in deterministic order`() {
        val legalMoves = GameRules.getLegalMoves(
            createSnapshot(
                board = linkedMapOf(
                    "d4" to Piece.gold,
                    "d5" to Piece.dragon,
                    "d7" to Piece.raven
                ),
                activeSide = Side.ravens,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf("sherwood-rules|ravens|d4:gold,d5:dragon,d7:raven")
            )
        )

        assertEquals(
            listOf(
                LegalMove("d7", "b7"),
                LegalMove("d7", "c7"),
                LegalMove("d7", "d6"),
                LegalMove("d7", "e7"),
                LegalMove("d7", "f7")
            ),
            legalMoves
        )
    }

    @Test
    fun `sherwood legal moves keep the gold to one orthogonal step`() {
        val legalMoves = GameRules.getLegalMoves(
            createSnapshot(
                board = linkedMapOf(
                    "d4" to Piece.gold,
                    "a7" to Piece.raven
                ),
                activeSide = Side.dragons,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf("sherwood-rules|dragons|a7:raven,d4:gold")
            )
        )

        assertTrue(legalMoves.contains(LegalMove("d4", "c4")))
        assertTrue(legalMoves.contains(LegalMove("d4", "d3")))
        assertTrue(legalMoves.contains(LegalMove("d4", "d5")))
        assertTrue(legalMoves.contains(LegalMove("d4", "e4")))
        assertFalse(legalMoves.contains(LegalMove("d4", "d6")))
        assertFalse(legalMoves.contains(LegalMove("d4", "a4")))
    }

    @Test
    fun `sherwood legal moves exclude self exposing moves`() {
        val legalMoves = GameRules.getLegalMoves(
            createSnapshot(
                board = linkedMapOf(
                    "b4" to Piece.raven,
                    "c1" to Piece.dragon,
                    "g7" to Piece.gold
                ),
                activeSide = Side.ravens,
                ruleConfigurationId = "sherwood-rules",
                positionKeys = listOf("sherwood-rules|ravens|b4:raven,c1:dragon,g7:gold")
            )
        )

        assertFalse(legalMoves.contains(LegalMove("b4", "b1")))
    }

    private fun createFreePlayCaptureSnapshot(): GameSnapshot = createSnapshot(
        board = linkedMapOf(
            "d4" to Piece.gold,
            "a2" to Piece.dragon,
            "b2" to Piece.raven,
            "c2" to Piece.raven
        ),
        phase = Phase.capture,
        activeSide = Side.dragons,
        pendingMove = TurnRecord(type = TurnType.move, from = "a1", to = "a2")
    )

    private fun createSnapshot(
        board: Map<String, Piece> = emptyMap(),
        boardSize: Int = GameRules.defaultBoardSize,
        specialSquare: String = "d4",
        phase: Phase = Phase.move,
        activeSide: Side = Side.dragons,
        pendingMove: TurnRecord? = null,
        turns: List<TurnRecord> = emptyList(),
        ruleConfigurationId: String = GameRules.freePlayRuleConfigurationId,
        positionKeys: List<String> = emptyList()
    ): GameSnapshot = GameSnapshot(
        board = LinkedHashMap(board),
        boardSize = boardSize,
        specialSquare = specialSquare,
        phase = phase,
        activeSide = activeSide,
        pendingMove = pendingMove,
        turns = turns,
        ruleConfigurationId = ruleConfigurationId,
        positionKeys = positionKeys
    )
}
