package com.ayaziangames.mtg.model

import kotlin.test.Test
import kotlin.test.assertNotSame
import kotlin.test.assertSame

class ActionUpdateTest {
    @Test
    fun playerActionUpdatePreservesIdentityWhenUnchanged() {
        val action = PlayerAction(0, TapCommand(listOf(1)))
        assertSame(action, action.update())
    }

    @Test
    fun playerActionUpdateChangesWhenItsInputChanges() {
        val action = PlayerAction(0, TapCommand(listOf(1)))
        assertNotSame(action, action.update(playerIndex = 1, command = TapCommand(listOf(2))))
    }

    @Test
    fun playerCommandsPreserveIdentityWhenTheirReferencesAreUnchanged() {
        val command = TapCommand(listOf(1))
        assertSame(command, command.update())
    }
}
