package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.ActionCommand
import com.ayaziangames.mtg.model.CastCommand
import com.ayaziangames.mtg.model.DiscardCardsCommand
import com.ayaziangames.mtg.model.DrawCommand
import com.ayaziangames.mtg.model.HandCardReference
import com.ayaziangames.mtg.model.PassPriorityCommand
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayCommand
import com.ayaziangames.mtg.model.TapCommand
import com.ayaziangames.mtg.model.UntapCommand

@MtgDsl
class PlayerActionBuilder internal constructor() {
    private val assignedPlayer = SingleAssignment<Int?>("player", null)
    private val assignedAction = SingleAssignment<ActionCommand?>("action", null)

    var player: Int?
        get() = assignedPlayer.value
        set(value) = assignedPlayer.set(value)
    var action: ActionCommand?
        get() = assignedAction.value
        set(value) = assignedAction.set(value)

    fun draw(count: Int): DrawCommand {
        require(count > 0) { "Draw count must be positive." }
        return DrawCommand(count)
    }

    fun untap(permanentIndexes: List<Int>): UntapCommand =
        UntapCommand(permanentIndexes.toList())

    fun tap(vararg permanentIndexes: Int): TapCommand =
        TapCommand(permanentIndexes.toList())

    fun passPriority(): PassPriorityCommand =
        PassPriorityCommand

    fun handCard(index: Int): HandCardReference =
        HandCardReference(index)

    fun play(handCard: HandCardReference): PlayCommand =
        PlayCommand(handCard)

    fun cast(handCard: HandCardReference): CastCommand =
        CastCommand(handCard)

    fun discardCards(cardIndexes: List<Int>): DiscardCardsCommand =
        DiscardCardsCommand(cardIndexes.toList())

    internal fun build(): PlayerAction =
        PlayerAction(
            playerIndex = requireNotNull(player) { "Player action requires player." },
            command = requireNotNull(action) { "Player action requires action." }
        )
}

fun actionByPlayer(init: @MtgDsl PlayerActionBuilder.() -> Unit): PlayerAction =
    PlayerActionBuilder().apply(init).build()
