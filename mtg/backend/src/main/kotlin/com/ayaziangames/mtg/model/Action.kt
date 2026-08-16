package com.ayaziangames.mtg.model

sealed interface LoggedGameEntry

data class PlayerAction(
    val playerIndex: Int,
    val command: PlayerCommand
) : LoggedGameEntry {
    fun update(
        playerIndex: Int = this.playerIndex,
        command: PlayerCommand = this.command
    ): PlayerAction =
        if (playerIndex == this.playerIndex && command === this.command) this
        else PlayerAction(playerIndex, command)
}

sealed interface PlayerCommand

data class HandCardReference(val index: Int)

data class TapCommand(val permanentIndexes: List<Int>) : PlayerCommand {
    fun update(permanentIndexes: List<Int> = this.permanentIndexes): TapCommand =
        if (permanentIndexes === this.permanentIndexes) this else TapCommand(permanentIndexes)
}

data object PassPriorityCommand : PlayerCommand

data class PlayCommand(val handCard: HandCardReference) : PlayerCommand {
    fun update(handCard: HandCardReference = this.handCard): PlayCommand =
        if (handCard === this.handCard) this else PlayCommand(handCard)
}

data class CastCommand(val handCard: HandCardReference) : PlayerCommand {
    fun update(handCard: HandCardReference = this.handCard): CastCommand =
        if (handCard === this.handCard) this else CastCommand(handCard)
}

data class DiscardCardsCommand(val cardIndexes: List<Int>) : PlayerCommand {
    fun update(cardIndexes: List<Int> = this.cardIndexes): DiscardCardsCommand =
        if (cardIndexes === this.cardIndexes) this else DiscardCardsCommand(cardIndexes)
}

sealed interface GameAction : LoggedGameEntry {
    val controller: PlayerReference
}

data class UntapPermanentsAction(
    override val controller: PlayerReference,
    val permanents: List<PermanentReference>
) : GameAction

data class DrawCardsAction(
    override val controller: PlayerReference,
    val cards: List<CardReference>
) : GameAction

data class PlayLandAction(
    override val controller: PlayerReference,
    val card: CardReference,
    val permanent: PermanentReference
) : GameAction

data class CastSpellAction(
    override val controller: PlayerReference,
    val card: CardReference,
    val spell: SpellReference
) : GameAction

data class TapPermanentsAction(
    override val controller: PlayerReference,
    val permanents: List<PermanentReference>
) : GameAction

data class ResolveSpellAction(
    override val controller: PlayerReference,
    val spell: SpellReference,
    val permanent: PermanentReference
) : GameAction

data class DiscardCardsAction(
    override val controller: PlayerReference,
    val cards: List<CardReference>
) : GameAction

sealed interface GameEvent : LoggedGameEntry

data class PriorityChangedEvent(val player: PlayerReference) : GameEvent

data class TurnStateAdvancedEvent(
    val activePlayer: PlayerReference,
    val phase: GamePhase,
    val step: GameStep?,
    val playerWithPriority: PlayerReference?
) : GameEvent

data class PlayerLostEvent(val player: PlayerReference) : GameEvent

data class PlayerWonEvent(val player: PlayerReference) : GameEvent
