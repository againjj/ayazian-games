package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.BEGINNING
import com.ayaziangames.mtg.model.DRAW_STEP
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotEquals
import kotlin.test.assertSame

class CardDslTest {
    @Test
    fun buildsDeckCardsAsUniqueInstancesOfDatabaseDefinitions() {
        val cards = cardDatabase {
            name = "cards"
            cardDefinitions = listOf(
                cardDefinition {
                    name = "Forest"
                }
            )
        }

        val builtGame = game {
            availableCards = cards
            state = gameState {
                players = listOf(
                    player {
                        deck = listOf(card("Forest"), card("Forest"))
                        library = listOf(deckCard(0))
                        hand = listOf(deckCard(1))
                        life = 20
                    }
                )
                activePlayer = 0
                phase = BEGINNING
                step = DRAW_STEP
            }
        }

        val deck = builtGame.gameState.player.single().deck
        assertEquals(2, deck.size)
        assertNotEquals(deck[0], deck[1])
        assertSame(cards.cardNamed("Forest"), deck[0].definition)
        assertSame(cards.cardNamed("Forest"), deck[1].definition)
    }

    @Test
    fun rejectsDeckCardsThatAreMissingFromTheAvailableCardDatabase() {
        val exception = assertFailsWith<IllegalStateException> {
            game {
                availableCards = forestCardDatabase()
                state = gameState {
                    players = listOf(
                        player {
                            deck = listOf(card("Mountain"))
                            library = listOf(deckCard(0))
                            life = 20
                        }
                    )
                    activePlayer = 0
                    phase = BEGINNING
                }
            }
        }

        assertEquals("Unknown card definition: Mountain.", exception.message)
    }
}
