package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.DrawCommand
import com.ayaziangames.mtg.model.CastCommand
import com.ayaziangames.mtg.model.DiscardCardsCommand
import com.ayaziangames.mtg.model.HandCardReference
import com.ayaziangames.mtg.model.PassPriorityCommand
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayCommand
import com.ayaziangames.mtg.model.TapCommand
import com.ayaziangames.mtg.model.UntapCommand
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class ActionDslTest {
    @Test
    fun buildsPlayerActions() {
        val builtAction = actionByPlayer { player = 1; action = draw(2) }

        assertEquals(PlayerAction(playerIndex = 1, command = DrawCommand(2)), builtAction)

        assertEquals(
            PlayerAction(playerIndex = 0, command = UntapCommand(listOf(0, 2))),
            actionByPlayer { player = 0; action = untap(listOf(0, 2)) }
        )
        assertEquals(
            PlayerAction(playerIndex = 0, command = TapCommand(listOf(0, 2))),
            actionByPlayer { player = 0; action = tap(0, 2) }
        )
        assertEquals("actionByPlayer { player = 0; action = tap(0, 2) }", actionByPlayer { player = 0; action = tap(0, 2) }.serialize())
        assertEquals(
            PlayerAction(playerIndex = 1, command = PassPriorityCommand),
            actionByPlayer { player = 1; action = passPriority() }
        )
        assertEquals(
            PlayerAction(playerIndex = 0, command = PlayCommand(HandCardReference(2))),
            actionByPlayer { player = 0; action = play(handCard(2)) }
        )
        assertEquals("actionByPlayer { player = 0; action = play(handCard(2)) }", actionByPlayer { player = 0; action = play(handCard(2)) }.serialize())
        assertEquals(
            PlayerAction(playerIndex = 0, command = CastCommand(HandCardReference(2))),
            actionByPlayer { player = 0; action = cast(handCard(2)) }
        )
        assertEquals("actionByPlayer { player = 0; action = cast(handCard(2)) }", actionByPlayer { player = 0; action = cast(handCard(2)) }.serialize())
        assertEquals(
            PlayerAction(playerIndex = 0, command = DiscardCardsCommand(listOf(1, 3))),
            actionByPlayer { player = 0; action = discardCards(listOf(1, 3)) }
        )
    }

    @Test
    fun rejectsPlayerActionsWithoutExactlyOneCommand() {
        val missingPlayer = assertFailsWith<IllegalArgumentException> {
            actionByPlayer {
                action = draw(1)
            }
        }
        assertEquals("Player action requires player.", missingPlayer.message)

        val missingAction = assertFailsWith<IllegalArgumentException> {
            actionByPlayer {
                player = 0
            }
        }
        assertEquals("Player action requires action.", missingAction.message)

        val extraAction = assertFailsWith<IllegalArgumentException> {
            actionByPlayer {
                player = 0
                action = draw(1)
                action = passPriority()
            }
        }
        assertEquals("Property action can only be assigned once.", extraAction.message)
    }
}
