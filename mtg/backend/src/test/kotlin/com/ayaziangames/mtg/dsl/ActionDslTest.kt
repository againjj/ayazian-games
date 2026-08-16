package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.CastCommand
import com.ayaziangames.mtg.model.DiscardCardsCommand
import com.ayaziangames.mtg.model.HandCardReference
import com.ayaziangames.mtg.model.PassPriorityCommand
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayCommand
import com.ayaziangames.mtg.model.TapCommand
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class ActionDslTest {
    @Test
    fun buildsPlayerProvidedActions() {
        assertEquals(
            PlayerAction(0, TapCommand(listOf(0, 2))),
            actionByPlayer { player = 0; action = tap(0, 2) }
        )
        assertEquals(
            PlayerAction(1, PassPriorityCommand),
            actionByPlayer { player = 1; action = passPriority() }
        )
        assertEquals(
            PlayerAction(0, PlayCommand(HandCardReference(2))),
            actionByPlayer { player = 0; action = play(handCard(2)) }
        )
        assertEquals(
            PlayerAction(0, CastCommand(HandCardReference(2))),
            actionByPlayer { player = 0; action = cast(handCard(2)) }
        )
        assertEquals(
            PlayerAction(0, DiscardCardsCommand(listOf(1, 3))),
            actionByPlayer { player = 0; action = discardCards(listOf(1, 3)) }
        )
    }

    @Test
    fun rejectsPlayerActionsWithoutExactlyOneCommand() {
        assertEquals(
            "Player action requires player.",
            assertFailsWith<IllegalArgumentException> { actionByPlayer { action = passPriority() } }.message
        )
        assertEquals(
            "Player action requires action.",
            assertFailsWith<IllegalArgumentException> { actionByPlayer { player = 0 } }.message
        )
        assertEquals("Property action can only be assigned once.", assertFailsWith<IllegalArgumentException> {
            actionByPlayer { player = 0; action = passPriority(); action = tap(0) }
        }.message)
    }
}
