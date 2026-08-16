package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.BEGINNING
import com.ayaziangames.mtg.model.DRAW_STEP
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertSame

class GameDslTest {
    @Test
    fun buildsGamesWithAvailableCardsStateAndLog() {
        val cards = forestCardDatabase()
        val loggedAction = actionByPlayer { player = 0; this.action = passPriority() }

        val builtGame = game {
            availableCards = cards
            state = gameState {
                players = listOf(minimalPlayer())
                activePlayer = 0
                phase = BEGINNING
                step = DRAW_STEP
            }
            log = listOf(loggedAction)
        }

        assertSame(cards, builtGame.availableCards)
        assertEquals(0, builtGame.gameState.activePlayer)
        assertEquals(BEGINNING, builtGame.gameState.phase)
        assertEquals(DRAW_STEP, builtGame.gameState.step)
        assertEquals(listOf(loggedAction), builtGame.log)
    }

    @Test
    fun rejectsGameFieldsAssignedMoreThanOnce() {
        val cards = forestCardDatabase()

        val duplicateAvailableCards = assertFailsWith<IllegalArgumentException> {
            game {
                this.availableCards = cards
                this.availableCards = cards
            }
        }
        assertEquals("Property availableCards can only be assigned once.", duplicateAvailableCards.message)

        val log = assertFailsWith<IllegalArgumentException> {
            val loggedAction = actionByPlayer { player = 0; this.action = passPriority() }
            game {
                availableCards = cards
                this.log = listOf(loggedAction)
                this.log = emptyList()
            }
        }
        assertEquals("Property log can only be assigned once.", log.message)

        val gameState = assertFailsWith<IllegalArgumentException> {
            game {
                availableCards = cards
                state = gameState {
                    players = listOf(minimalPlayer())
                    activePlayer = 0
                    phase = BEGINNING
                    step = DRAW_STEP
                }
                state = gameState {
                    players = listOf(minimalPlayer())
                    activePlayer = 0
                    phase = BEGINNING
                    step = DRAW_STEP
                }
            }
        }
        assertEquals("Property state can only be assigned once.", gameState.message)
    }
}
