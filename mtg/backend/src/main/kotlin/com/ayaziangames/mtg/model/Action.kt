package com.ayaziangames.mtg.model

data class PlayerAction(
    val playerIndex: Int,
    val command: ActionCommand
) {
    fun serialize(): String =
        "actionByPlayer { player = $playerIndex; action = ${command.serialize()} }"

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

sealed interface ActionCommand {
    fun serialize(): String
}

data class HandCardReference(val index: Int) {
    fun serialize(): String =
        "handCard($index)"
}

data class DrawCommand(val count: Int) : ActionCommand {
    override fun serialize(): String =
        "draw($count)"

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
    override fun serialize(): String =
        "untap(${permanentIndexes.joinToString(prefix = "listOf(", postfix = ")")})"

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
    override fun serialize(): String =
        "tap(${permanentIndexes.joinToString()})"

    fun update(
        permanentIndexes: List<Int> = this.permanentIndexes
    ): TapCommand =
        if (permanentIndexes === this.permanentIndexes) {
            this
        } else {
            TapCommand(permanentIndexes)
        }
}

data object PassPriorityCommand : ActionCommand {
    override fun serialize(): String =
        "passPriority()"
}

data class PlayCommand(val handCard: HandCardReference) : ActionCommand {
    override fun serialize(): String =
        "play(${handCard.serialize()})"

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
    override fun serialize(): String =
        "cast(${handCard.serialize()})"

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
    override fun serialize(): String =
        "discardCards(${cardIndexes.joinToString(prefix = "listOf(", postfix = ")")})"

    fun update(
        cardIndexes: List<Int> = this.cardIndexes
    ): DiscardCardsCommand =
        if (cardIndexes === this.cardIndexes) {
            this
        } else {
            DiscardCardsCommand(cardIndexes)
        }
}
