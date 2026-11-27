package com.ayaziangames.game

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.bot.machine.*
import com.ayaziangames.game.bot.strategy.*
import com.ayaziangames.game.model.*
import com.ayaziangames.game.persistence.*
import com.ayaziangames.game.rules.*
import com.ayaziangames.game.session.*
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SherwoodBotSearchTest {

    @Test
    fun `fast Sherwood search legal move generation matches canonical rules`() {
        representativeSnapshots().forEach { snapshot ->
            assertTrue(SherwoodBotSearch.supports(snapshot))
            assertEquals(GameRules.getLegalMoves(snapshot), SherwoodBotSearch.getLegalMoves(snapshot))
            assertEquals(GameRules.countLegalMoves(snapshot), SherwoodBotSearch.countLegalMoves(snapshot))
        }
    }

    @Test
    fun `fast Sherwood search move application matches canonical rules for representative legal moves`() {
        representativeSnapshots().forEach { snapshot ->
            GameRules.getLegalMoves(snapshot)
                .take(8)
                .forEach { move ->
                    assertEquals(
                        GameRules.movePiece(snapshot, move.origin, move.destination),
                        SherwoodBotSearch.applyMove(snapshot, move)
                    )
                }
        }
    }

    private fun representativeSnapshots(): List<GameSnapshot> = listOf(
        GameRules.startGame("sherwood-rules"),
        GameRules.startGame("sherwood-x-9"),
        sherwoodRegressionPosition()
    )

    private fun sherwoodRegressionPosition(): GameSnapshot =
        GameRules.startGame("sherwood-rules")
            .let { GameRules.movePiece(it, "b4", "b3") }
            .let { GameRules.movePiece(it, "c4", "c5") }
            .let { GameRules.movePiece(it, "d2", "c2") }
            .let { GameRules.movePiece(it, "d3", "c3") }
}
