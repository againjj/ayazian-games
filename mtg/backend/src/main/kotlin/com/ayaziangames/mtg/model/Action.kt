package com.ayaziangames.mtg.model

data class PlayerAction(
    val playerIndex: Int,
    val command: ActionCommand
) {
    fun update(
        playerIndex: Int = this.playerIndex,
        command: ActionCommand = this.command
    ): PlayerAction =
        if (
            playerIndex == this.playerIndex &&
            command === this.command
        ) {
            this
        } else {
            PlayerAction(
                playerIndex = playerIndex,
                command = command
            )
        }
}

sealed interface ActionCommand

data class HandCardReference(val index: Int)

data class DrawCommand(val count: Int) : ActionCommand {
    fun update(
        count: Int = this.count
    ): DrawCommand =
        if (count == this.count) {
            this
        } else {
            DrawCommand(count)
        }
}

data class UntapCommand(val permanentIndexes: List<Int>) : ActionCommand {
    fun update(
        permanentIndexes: List<Int> = this.permanentIndexes
    ): UntapCommand =
        if (permanentIndexes === this.permanentIndexes) {
            this
        } else {
            UntapCommand(permanentIndexes)
        }
}

data class TapCommand(val permanentIndexes: List<Int>) : ActionCommand {
    fun update(
        permanentIndexes: List<Int> = this.permanentIndexes
    ): TapCommand =
        if (permanentIndexes === this.permanentIndexes) {
            this
        } else {
            TapCommand(permanentIndexes)
    }
}

data object PassPriorityCommand : ActionCommand

data class PlayCommand(val handCard: HandCardReference) : ActionCommand {
    fun update(
        handCard: HandCardReference = this.handCard
    ): PlayCommand =
        if (handCard === this.handCard) {
            this
        } else {
            PlayCommand(handCard)
        }
}

data class CastCommand(val handCard: HandCardReference) : ActionCommand {
    fun update(
        handCard: HandCardReference = this.handCard
    ): CastCommand =
        if (handCard === this.handCard) {
            this
        } else {
            CastCommand(handCard)
        }
}

data class DiscardCardsCommand(val cardIndexes: List<Int>) : ActionCommand {
    fun update(
        cardIndexes: List<Int> = this.cardIndexes
    ): DiscardCardsCommand =
        if (cardIndexes === this.cardIndexes) {
            this
        } else {
            DiscardCardsCommand(cardIndexes)
        }
}
